import type { InterfaceAbi } from 'ethers';

/**
 * Smart Contract ABI Placeholder
 *
 * Replace this empty array with the compiled JSON ABI exported by your
 * Solidity smart contract (e.g. from Hardhat/Foundry artifacts).
 *
 * Expected contract capabilities to align with the frontend integration layer:
 * - approveLoan(string applicationId, string decisionReasonHash)
 * - rejectLoan(string applicationId, string decisionReasonHash)
 * - disburseLoan(string applicationId, address borrowerAddress, uint256 amount)
 * - recordRepayment(string applicationId, uint256 amount)
 * - Events: LoanApproved, LoanRejected, LoanDisbursed, RepaymentRecorded
 */
export const LENDING_CONTRACT_ABI: InterfaceAbi = [];
