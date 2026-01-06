// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./ROSCA.sol";
import "./ReputationRegistry.sol";

/**
 * @title ROSCAFactory
 * @notice Factory contract to create and track ROSCA instances
 */
contract ROSCAFactory {
    // ============ State Variables ============

    address public immutable token;
    ReputationRegistry public immutable reputationRegistry;
    address public owner;

    // All ROSCAs created
    address[] public allROSCAs;

    // Creator => their ROSCAs
    mapping(address => address[]) public creatorROSCAs;

    // Member => ROSCAs they're part of
    mapping(address => address[]) public memberROSCAs;

    // ROSCA address => exists
    mapping(address => bool) public isROSCA;

    // Default parameters
    uint256 public defaultRoundDuration = 7 days;
    uint256 public defaultGracePeriod = 48 hours;

    // ============ Events ============

    event ROSCACreated(
        address indexed roscaAddress,
        address indexed creator,
        uint256 contributionAmount,
        uint256 maxMembers,
        uint256 roundDuration
    );

    event MemberJoinedROSCA(address indexed rosca, address indexed member);
    event DefaultParametersUpdated(uint256 roundDuration, uint256 gracePeriod);

    // ============ Modifiers ============

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    // ============ Constructor ============

    constructor(address _token, address _reputationRegistry) {
        require(_token != address(0), "Invalid token");
        require(_reputationRegistry != address(0), "Invalid registry");

        token = _token;
        reputationRegistry = ReputationRegistry(_reputationRegistry);
        owner = msg.sender;
    }

    // ============ Create ROSCA ============

    /**
     * @notice Create a new ROSCA
     * @param contributionAmount Amount each member contributes per round
     * @param maxMembers Maximum number of members (3-12)
     * @param roundDuration Duration of each round (0 = use default)
     * @param gracePeriod Grace period for late payments (0 = use default)
     * @return roscaAddress The address of the new ROSCA contract
     */
    function createROSCA(
        uint256 contributionAmount,
        uint256 maxMembers,
        uint256 roundDuration,
        uint256 gracePeriod
    ) external returns (address roscaAddress) {
        require(contributionAmount > 0, "Contribution must be > 0");
        require(maxMembers >= 3 && maxMembers <= 12, "Members must be 3-12");

        // Use defaults if not specified
        uint256 _roundDuration = roundDuration > 0 ? roundDuration : defaultRoundDuration;
        uint256 _gracePeriod = gracePeriod > 0 ? gracePeriod : defaultGracePeriod;

        // Deploy new ROSCA
        ROSCA newROSCA = new ROSCA(
            token,
            address(reputationRegistry),
            msg.sender,
            contributionAmount,
            maxMembers,
            _roundDuration,
            _gracePeriod
        );

        roscaAddress = address(newROSCA);

        // Authorize ROSCA to update reputations
        reputationRegistry.authorizeContract(roscaAddress);

        // Track the ROSCA
        allROSCAs.push(roscaAddress);
        creatorROSCAs[msg.sender].push(roscaAddress);
        isROSCA[roscaAddress] = true;

        emit ROSCACreated(
            roscaAddress,
            msg.sender,
            contributionAmount,
            maxMembers,
            _roundDuration
        );

        return roscaAddress;
    }

    /**
     * @notice Quick create with minimal parameters
     * @param contributionAmount Amount each member contributes per round
     * @param maxMembers Maximum number of members
     */
    function createROSCASimple(
        uint256 contributionAmount,
        uint256 maxMembers
    ) external returns (address) {
        return this.createROSCA(contributionAmount, maxMembers, 0, 0);
    }

    // ============ Track Membership ============

    /**
     * @notice Record that a member joined a ROSCA (called by frontend or ROSCA)
     * @param rosca The ROSCA address
     * @param member The member address
     */
    function recordMemberJoined(address rosca, address member) external {
        require(isROSCA[rosca], "Not a valid ROSCA");
        // Only allow the ROSCA itself or owner to record
        require(msg.sender == rosca || msg.sender == owner, "Not authorized");

        memberROSCAs[member].push(rosca);
        emit MemberJoinedROSCA(rosca, member);
    }

    // ============ View Functions ============

    /**
     * @notice Get total number of ROSCAs created
     */
    function getTotalROSCAs() external view returns (uint256) {
        return allROSCAs.length;
    }

    /**
     * @notice Get all ROSCA addresses
     */
    function getAllROSCAs() external view returns (address[] memory) {
        return allROSCAs;
    }

    /**
     * @notice Get ROSCAs with pagination
     * @param offset Starting index
     * @param limit Max number to return
     */
    function getROSCAs(uint256 offset, uint256 limit) external view returns (address[] memory) {
        uint256 total = allROSCAs.length;
        if (offset >= total) {
            return new address[](0);
        }

        uint256 end = offset + limit;
        if (end > total) {
            end = total;
        }

        address[] memory result = new address[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            result[i - offset] = allROSCAs[i];
        }

        return result;
    }

    /**
     * @notice Get ROSCAs created by a user
     */
    function getCreatorROSCAs(address creator) external view returns (address[] memory) {
        return creatorROSCAs[creator];
    }

    /**
     * @notice Get ROSCAs a user is a member of
     */
    function getMemberROSCAs(address member) external view returns (address[] memory) {
        return memberROSCAs[member];
    }

    /**
     * @notice Get active ROSCAs (PENDING or ACTIVE state)
     */
    function getActiveROSCAs() external view returns (address[] memory) {
        // Count active first
        uint256 activeCount = 0;
        for (uint256 i = 0; i < allROSCAs.length; i++) {
            ROSCA rosca = ROSCA(allROSCAs[i]);
            ROSCA.ROSCAState state = rosca.state();
            if (state == ROSCA.ROSCAState.PENDING || state == ROSCA.ROSCAState.ACTIVE) {
                activeCount++;
            }
        }

        // Collect active
        address[] memory active = new address[](activeCount);
        uint256 idx = 0;
        for (uint256 i = 0; i < allROSCAs.length; i++) {
            ROSCA rosca = ROSCA(allROSCAs[i]);
            ROSCA.ROSCAState state = rosca.state();
            if (state == ROSCA.ROSCAState.PENDING || state == ROSCA.ROSCAState.ACTIVE) {
                active[idx] = allROSCAs[i];
                idx++;
            }
        }

        return active;
    }

    /**
     * @notice Get joinable ROSCAs (PENDING state with available spots)
     */
    function getJoinableROSCAs() external view returns (address[] memory) {
        uint256 joinableCount = 0;

        // Count joinable
        for (uint256 i = 0; i < allROSCAs.length; i++) {
            ROSCA rosca = ROSCA(allROSCAs[i]);
            if (rosca.state() == ROSCA.ROSCAState.PENDING) {
                if (rosca.memberCount() < rosca.maxMembers()) {
                    joinableCount++;
                }
            }
        }

        // Collect joinable
        address[] memory joinable = new address[](joinableCount);
        uint256 idx = 0;
        for (uint256 i = 0; i < allROSCAs.length; i++) {
            ROSCA rosca = ROSCA(allROSCAs[i]);
            if (rosca.state() == ROSCA.ROSCAState.PENDING) {
                if (rosca.memberCount() < rosca.maxMembers()) {
                    joinable[idx] = allROSCAs[i];
                    idx++;
                }
            }
        }

        return joinable;
    }

    // ============ Admin Functions ============

    /**
     * @notice Update default parameters for new ROSCAs
     */
    function setDefaultParameters(
        uint256 _roundDuration,
        uint256 _gracePeriod
    ) external onlyOwner {
        require(_roundDuration >= 1 hours, "Round duration too short");
        defaultRoundDuration = _roundDuration;
        defaultGracePeriod = _gracePeriod;
        emit DefaultParametersUpdated(_roundDuration, _gracePeriod);
    }

    /**
     * @notice Transfer ownership
     */
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Invalid address");
        owner = newOwner;
    }
}
