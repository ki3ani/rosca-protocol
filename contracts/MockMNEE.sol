// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockMNEE
 * @notice Mock MNEE token for testing on Sepolia testnet
 * @dev Anyone can mint tokens for testing purposes
 */
contract MockMNEE is ERC20 {
    uint8 private constant DECIMALS = 6; // MNEE uses 6 decimals like USDC

    constructor() ERC20("Mock MNEE", "MNEE") {
        // Mint initial supply to deployer
        _mint(msg.sender, 1_000_000 * 10**DECIMALS);
    }

    function decimals() public pure override returns (uint8) {
        return DECIMALS;
    }

    /**
     * @notice Mint tokens for testing
     * @param to Address to receive tokens
     * @param amount Amount to mint (in smallest units)
     */
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    /**
     * @notice Convenience function to mint tokens with human-readable amount
     * @param to Address to receive tokens
     * @param amount Amount in whole tokens (e.g., 100 = 100 MNEE)
     */
    function mintTokens(address to, uint256 amount) external {
        _mint(to, amount * 10**DECIMALS);
    }
}
