// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title ReputationRegistry
 * @notice On-chain credit scoring system for ROSCA participants
 * @dev Tracks user reputation based on ROSCA participation history
 */
contract ReputationRegistry {
    // Reputation points
    uint256 public constant POINTS_COMPLETE_MEMBER = 10;
    uint256 public constant POINTS_COMPLETE_CREATOR = 15;
    uint256 public constant POINTS_DEFAULT = 50; // Subtracted
    uint256 public constant POINTS_LATE_PAYMENT = 5; // Subtracted

    // Collateral tiers (in basis points, e.g., 2500 = 25%)
    uint256 public constant COLLATERAL_TIER_1 = 2500; // Rep 0-20: 25%
    uint256 public constant COLLATERAL_TIER_2 = 2000; // Rep 21-50: 20%
    uint256 public constant COLLATERAL_TIER_3 = 1500; // Rep 51-100: 15%
    uint256 public constant COLLATERAL_TIER_4 = 1000; // Rep 100+: 10%

    struct UserStats {
        uint256 reputation;
        uint256 completedROSCAs;
        uint256 createdROSCAs;
        uint256 defaultedROSCAs;
        uint256 latePayments;
        uint256 totalSaved; // In token smallest units
    }

    // User address => stats
    mapping(address => UserStats) public userStats;

    // Authorized ROSCA contracts that can update reputation
    mapping(address => bool) public authorizedContracts;

    // Owner for managing authorized contracts
    address public owner;

    // Events
    event ReputationUpdated(address indexed user, uint256 newReputation, string reason);
    event ContractAuthorized(address indexed contractAddress);
    event ContractDeauthorized(address indexed contractAddress);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyAuthorized() {
        require(authorizedContracts[msg.sender] || msg.sender == owner, "Not authorized");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    /**
     * @notice Authorize a ROSCA contract to update reputations
     * @param contractAddress The ROSCA contract address
     */
    function authorizeContract(address contractAddress) external onlyOwner {
        authorizedContracts[contractAddress] = true;
        emit ContractAuthorized(contractAddress);
    }

    /**
     * @notice Remove authorization from a contract
     * @param contractAddress The contract address to deauthorize
     */
    function deauthorizeContract(address contractAddress) external onlyOwner {
        authorizedContracts[contractAddress] = false;
        emit ContractDeauthorized(contractAddress);
    }

    /**
     * @notice Record successful ROSCA completion for a member
     * @param user The member's address
     * @param savedAmount Amount saved in this ROSCA
     */
    function recordCompletion(address user, uint256 savedAmount) external onlyAuthorized {
        UserStats storage stats = userStats[user];
        stats.reputation += POINTS_COMPLETE_MEMBER;
        stats.completedROSCAs += 1;
        stats.totalSaved += savedAmount;

        emit ReputationUpdated(user, stats.reputation, "ROSCA completed");
    }

    /**
     * @notice Record successful ROSCA completion for the creator
     * @param creator The creator's address
     * @param savedAmount Amount saved in this ROSCA
     */
    function recordCreatorCompletion(address creator, uint256 savedAmount) external onlyAuthorized {
        UserStats storage stats = userStats[creator];
        stats.reputation += POINTS_COMPLETE_CREATOR;
        stats.createdROSCAs += 1;
        stats.totalSaved += savedAmount;

        emit ReputationUpdated(creator, stats.reputation, "ROSCA created and completed");
    }

    /**
     * @notice Record a default (missed payment that couldn't be recovered)
     * @param user The defaulter's address
     */
    function recordDefault(address user) external onlyAuthorized {
        UserStats storage stats = userStats[user];

        // Prevent underflow
        if (stats.reputation >= POINTS_DEFAULT) {
            stats.reputation -= POINTS_DEFAULT;
        } else {
            stats.reputation = 0;
        }

        stats.defaultedROSCAs += 1;

        emit ReputationUpdated(user, stats.reputation, "Default recorded");
    }

    /**
     * @notice Record a late payment (paid during grace period)
     * @param user The late payer's address
     */
    function recordLatePayment(address user) external onlyAuthorized {
        UserStats storage stats = userStats[user];

        if (stats.reputation >= POINTS_LATE_PAYMENT) {
            stats.reputation -= POINTS_LATE_PAYMENT;
        } else {
            stats.reputation = 0;
        }

        stats.latePayments += 1;

        emit ReputationUpdated(user, stats.reputation, "Late payment");
    }

    /**
     * @notice Get user's reputation score
     * @param user The user's address
     * @return The reputation score
     */
    function getReputation(address user) external view returns (uint256) {
        return userStats[user].reputation;
    }

    /**
     * @notice Get full stats for a user
     * @param user The user's address
     * @return stats The user's full statistics
     */
    function getUserStats(address user) external view returns (UserStats memory) {
        return userStats[user];
    }

    /**
     * @notice Calculate required collateral percentage based on reputation
     * @param user The user's address
     * @return Collateral percentage in basis points (e.g., 2000 = 20%)
     */
    function getRequiredCollateralBps(address user) external view returns (uint256) {
        uint256 rep = userStats[user].reputation;

        if (rep > 100) {
            return COLLATERAL_TIER_4; // 10%
        } else if (rep > 50) {
            return COLLATERAL_TIER_3; // 15%
        } else if (rep > 20) {
            return COLLATERAL_TIER_2; // 20%
        } else {
            return COLLATERAL_TIER_1; // 25%
        }
    }

    /**
     * @notice Calculate actual collateral amount needed
     * @param user The user's address
     * @param totalObligation The total ROSCA obligation (contribution * rounds)
     * @return The collateral amount required
     */
    function calculateCollateral(address user, uint256 totalObligation) external view returns (uint256) {
        uint256 bps = this.getRequiredCollateralBps(user);
        return (totalObligation * bps) / 10000;
    }

    /**
     * @notice Transfer ownership
     * @param newOwner The new owner address
     */
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Invalid address");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}
