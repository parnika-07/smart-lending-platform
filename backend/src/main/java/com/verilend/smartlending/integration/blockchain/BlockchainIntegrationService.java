package com.verilend.smartlending.integration.blockchain;

import com.verilend.smartlending.enums.BlockchainStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.web3j.abi.FunctionEncoder;
import org.web3j.abi.datatypes.Function;
import org.web3j.abi.datatypes.Utf8String;
import org.web3j.abi.datatypes.generated.Uint256;
import org.web3j.crypto.Credentials;
import org.web3j.crypto.WalletUtils;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.methods.response.EthChainId;
import org.web3j.protocol.core.methods.response.EthSendTransaction;
import org.web3j.protocol.core.methods.response.TransactionReceipt;
import org.web3j.protocol.http.HttpService;
import org.web3j.tx.RawTransactionManager;
import org.web3j.tx.gas.DefaultGasProvider;
import org.web3j.tx.response.PollingTransactionReceiptProcessor;
import org.web3j.tx.response.TransactionReceiptProcessor;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

/**
 * Web3j Ethereum Smart Contract Integration Layer.
 *
 * Intentionally does NOT invent a contract address, ABI, or fake confirmed transaction hash.
 * When ETHEREUM_RPC_URL, SMART_CONTRACT_ADDRESS, and BLOCKCHAIN_PRIVATE_KEY are configured,
 * submits real signed EVM transactions and awaits receipt confirmation.
 */
@Service
public class BlockchainIntegrationService {

    public record BlockchainOperationResult(
            BlockchainStatus status,
            String transactionHash,
            String message
    ) {}

    private final String rpcUrl;
    private final long chainId;
    private final String contractAddress;
    private final String abiPath;
    private final String privateKey;

    public BlockchainIntegrationService(
            @Value("${app.blockchain.rpc-url:}") String rpcUrl,
            @Value("${app.blockchain.chain-id:31337}") long chainId,
            @Value("${app.blockchain.contract-address:}") String contractAddress,
            @Value("${app.blockchain.abi-path:}") String abiPath,
            @Value("${app.blockchain.private-key:}") String privateKey) {
        this.rpcUrl = rpcUrl == null ? "" : rpcUrl.trim();
        this.chainId = chainId;
        this.contractAddress = contractAddress == null ? "" : contractAddress.trim();
        this.abiPath = abiPath == null ? "" : abiPath.trim();
        this.privateKey = privateKey == null ? "" : privateKey.trim();
    }

    public boolean isConfigured() {
        return !rpcUrl.isEmpty()
                && !contractAddress.isEmpty()
                && WalletUtils.isValidAddress(contractAddress)
                && !privateKey.isEmpty();
    }

    public String getContractAddress() {
        return contractAddress;
    }

    public String getRpcUrl() {
        return rpcUrl;
    }

    public long getChainId() {
        return chainId;
    }

    public String getAbiPath() {
        return abiPath;
    }

    public BlockchainOperationResult approveLoan(String applicationRef, String reason) {
        Function function = new Function(
                "approveLoan",
                List.of(new Utf8String(applicationRef), new Utf8String(reason)),
                Collections.emptyList()
        );
        return executeContractWrite(function);
    }

    public BlockchainOperationResult rejectLoan(String applicationRef, String reason) {
        Function function = new Function(
                "rejectLoan",
                List.of(new Utf8String(applicationRef), new Utf8String(reason)),
                Collections.emptyList()
        );
        return executeContractWrite(function);
    }

    public BlockchainOperationResult disburseLoan(String applicationRef, BigDecimal amount) {
        BigInteger scaledAmount = amount.multiply(BigDecimal.valueOf(100)).toBigInteger();
        Function function = new Function(
                "disburseLoan",
                List.of(new Utf8String(applicationRef), new Uint256(scaledAmount)),
                Collections.emptyList()
        );
        return executeContractWrite(function);
    }

    public BlockchainOperationResult recordRepayment(String applicationRef, BigDecimal amount) {
        BigInteger scaledAmount = amount.multiply(BigDecimal.valueOf(100)).toBigInteger();
        Function function = new Function(
                "recordRepayment",
                List.of(new Utf8String(applicationRef), new Uint256(scaledAmount)),
                Collections.emptyList()
        );
        return executeContractWrite(function);
    }

    public Optional<TransactionReceipt> getTransactionReceipt(String txHash) {
        if (rpcUrl.isEmpty() || txHash == null || txHash.isBlank()) {
            return Optional.empty();
        }
        Web3j web3j = buildWeb3j();
        try {
            return web3j.ethGetTransactionReceipt(txHash).send().getTransactionReceipt();
        } catch (Exception ex) {
            return Optional.empty();
        } finally {
            web3j.shutdown();
        }
    }

    protected Web3j buildWeb3j() {
        return Web3j.build(new HttpService(rpcUrl));
    }

    protected BlockchainOperationResult executeContractWrite(Function function) {
        if (contractAddress.isEmpty() || rpcUrl.isEmpty() || privateKey.isEmpty()) {
            return new BlockchainOperationResult(
                    BlockchainStatus.NOT_CONFIGURED,
                    null,
                    "Smart contract integration not configured (awaiting ETHEREUM_RPC_URL, SMART_CONTRACT_ADDRESS, and BLOCKCHAIN_PRIVATE_KEY)."
            );
        }

        if (!WalletUtils.isValidAddress(contractAddress)) {
            return new BlockchainOperationResult(
                    BlockchainStatus.FAILED,
                    null,
                    "Invalid SMART_CONTRACT_ADDRESS configuration."
            );
        }

        Web3j web3j = buildWeb3j();
        try {
            EthChainId networkChain = web3j.ethChainId().send();
            if (networkChain.hasError()) {
                return new BlockchainOperationResult(
                        BlockchainStatus.FAILED,
                        null,
                        "Ethereum RPC error: " + networkChain.getError().getMessage()
                );
            }

            Credentials credentials = Credentials.create(privateKey);
            RawTransactionManager txManager = new RawTransactionManager(web3j, credentials, chainId);
            String encodedFunction = FunctionEncoder.encode(function);

            EthSendTransaction sendTx = txManager.sendTransaction(
                    DefaultGasProvider.GAS_PRICE,
                    DefaultGasProvider.GAS_LIMIT,
                    contractAddress,
                    encodedFunction,
                    BigInteger.ZERO
            );

            if (sendTx.hasError()) {
                return new BlockchainOperationResult(
                        BlockchainStatus.FAILED,
                        null,
                        "Transaction submission rejected: " + sendTx.getError().getMessage()
                );
            }

            String txHash = sendTx.getTransactionHash();
            TransactionReceiptProcessor receiptProcessor =
                    new PollingTransactionReceiptProcessor(web3j, 1500, 10);
            TransactionReceipt receipt = receiptProcessor.waitForTransactionReceipt(txHash);

            if (receipt.isStatusOK()) {
                return new BlockchainOperationResult(
                        BlockchainStatus.CONFIRMED,
                        txHash,
                        "Smart contract transaction confirmed in block " + receipt.getBlockNumber()
                );
            }
            return new BlockchainOperationResult(
                    BlockchainStatus.REVERTED,
                    txHash,
                    "Smart contract transaction reverted on-chain."
            );
        } catch (Exception ex) {
            return new BlockchainOperationResult(
                    BlockchainStatus.FAILED,
                    null,
                    "Blockchain RPC/execution error (" + ex.getClass().getSimpleName() + "): " + ex.getMessage()
            );
        } finally {
            web3j.shutdown();
        }
    }
}
