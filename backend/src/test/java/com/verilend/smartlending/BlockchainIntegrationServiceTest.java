package com.verilend.smartlending;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.verilend.smartlending.enums.BlockchainStatus;
import com.verilend.smartlending.integration.blockchain.BlockchainIntegrationService;
import okhttp3.mockwebserver.Dispatcher;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import okhttp3.mockwebserver.RecordedRequest;
import org.jetbrains.annotations.NotNull;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.web3j.crypto.Hash;

import java.math.BigDecimal;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class BlockchainIntegrationServiceTest {

    private static final String TEST_PRIVATE_KEY =
            "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"; // Hardhat #0 public test key
    private static final String TEST_CONTRACT_ADDRESS =
            "0x5FbDB2315678afecb367f032d93F642f64180aa3";

    private MockWebServer rpcServer;
    private final ObjectMapper mapper = new ObjectMapper();

    @BeforeEach
    void setUp() throws Exception {
        rpcServer = new MockWebServer();
        rpcServer.start();
    }

    @AfterEach
    void tearDown() throws Exception {
        rpcServer.shutdown();
    }

    @Test
    void returnsNotConfiguredWhenContractOrRpcMissing() {
        BlockchainIntegrationService svc = new BlockchainIntegrationService("", 31337, "", "", "");
        assertThat(svc.isConfigured()).isFalse();

        var result = svc.approveLoan("APP-101", "Meets criteria");
        assertThat(result.status()).isEqualTo(BlockchainStatus.NOT_CONFIGURED);
        assertThat(result.transactionHash()).isNull();
    }

    @Test
    void returnsFailedOnInvalidContractAddress() {
        BlockchainIntegrationService svc = new BlockchainIntegrationService(
                rpcServer.url("/").toString(), 31337, "not-an-address", "", TEST_PRIVATE_KEY);
        assertThat(svc.isConfigured()).isFalse();

        var result = svc.disburseLoan("APP-101", new BigDecimal("10000"));
        assertThat(result.status()).isEqualTo(BlockchainStatus.FAILED);
        assertThat(result.message()).contains("Invalid SMART_CONTRACT_ADDRESS");
    }

    @Test
    void confirmsTransactionOnValidRpcReceipt() {
        AtomicReference<String> computedHash = new AtomicReference<>();
        rpcServer.setDispatcher(buildRpcDispatcher(computedHash, "0x1"));

        BlockchainIntegrationService svc = new BlockchainIntegrationService(
                rpcServer.url("/").toString(), 31337, TEST_CONTRACT_ADDRESS, "", TEST_PRIVATE_KEY);

        var result = svc.approveLoan("APP-101", "Approved");
        assertThat(result.status()).withFailMessage(result.message()).isEqualTo(BlockchainStatus.CONFIRMED);
        assertThat(result.transactionHash()).isEqualTo(computedHash.get());
    }

    @Test
    void detectsRevertedOnChainTransaction() {
        AtomicReference<String> computedHash = new AtomicReference<>();
        rpcServer.setDispatcher(buildRpcDispatcher(computedHash, "0x0"));

        BlockchainIntegrationService svc = new BlockchainIntegrationService(
                rpcServer.url("/").toString(), 31337, TEST_CONTRACT_ADDRESS, "", TEST_PRIVATE_KEY);

        var result = svc.recordRepayment("APP-101", new BigDecimal("500"));
        assertThat(result.status()).withFailMessage(result.message()).isEqualTo(BlockchainStatus.REVERTED);
        assertThat(result.transactionHash()).isEqualTo(computedHash.get());
    }

    @Test
    void handlesRpcUnavailableGracefully() throws Exception {
        rpcServer.shutdown();
        BlockchainIntegrationService svc = new BlockchainIntegrationService(
                rpcServer.url("/").toString(), 31337, TEST_CONTRACT_ADDRESS, "", TEST_PRIVATE_KEY);

        var result = svc.disburseLoan("APP-101", new BigDecimal("1000"));
        assertThat(result.status()).isEqualTo(BlockchainStatus.FAILED);
        assertThat(result.transactionHash()).isNull();
    }

    private Dispatcher buildRpcDispatcher(AtomicReference<String> computedHash, String receiptStatusHex) {
        return new Dispatcher() {
            @NotNull
            @Override
            public MockResponse dispatch(@NotNull RecordedRequest request) {
                try {
                    JsonNode req = mapper.readTree(request.getBody().readUtf8());
                    long id = req.path("id").asLong(1);
                    String method = req.path("method").asText();

                    String resultJson = switch (method) {
                        case "eth_chainId" -> "\"0x7a69\"";
                        case "net_version" -> "\"31337\"";
                        case "eth_getTransactionCount", "eth_blockNumber", "eth_gasPrice" -> "\"0x5\"";
                        case "eth_sendRawTransaction" -> {
                            String rawHex = req.path("params").get(0).asText();
                            String txHash = Hash.sha3(rawHex);
                            computedHash.set(txHash);
                            yield "\"" + txHash + "\"";
                        }
                        case "eth_getTransactionReceipt" -> """
                                {
                                  "transactionHash": "%s",
                                  "transactionIndex": "0x0",
                                  "blockHash": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                                  "blockNumber": "0x5",
                                  "from": "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
                                  "to": "%s",
                                  "cumulativeGasUsed": "0x5208",
                                  "gasUsed": "0x5208",
                                  "status": "%s",
                                  "logs": []
                                }
                                """.formatted(computedHash.get(), TEST_CONTRACT_ADDRESS, receiptStatusHex);
                        default -> "null";
                    };

                    return new MockResponse()
                            .setHeader("Content-Type", "application/json")
                            .setBody("{\"jsonrpc\":\"2.0\",\"id\":" + id + ",\"result\":" + resultJson + "}");
                } catch (Exception e) {
                    return new MockResponse().setResponseCode(500);
                }
            }
        };
    }
}
