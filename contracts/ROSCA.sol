// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./interfaces/IERC20.sol";
import "./ReputationRegistry.sol";

/**
 * @title ROSCA
 * @notice Rotating Savings and Credit Association with auction-based payouts
 * @dev Each ROSCA instance manages one savings circle
 */
contract ROSCA {
    // ============ Enums ============

    enum ROSCAState {
        PENDING,      // Waiting for members to join
        ACTIVE,       // Running, contributions and bidding ongoing
        COMPLETED,    // All rounds complete
        CANCELLED     // Cancelled before starting
    }

    enum RoundState {
        CONTRIBUTION, // Members contributing
        BIDDING,      // Auction for payout
        GRACE_PERIOD, // Grace period for late payments
        SETTLED       // Round complete, payout made
    }

    // ============ Structs ============

    struct Member {
        address addr;
        uint256 collateralDeposited;
        bool hasReceivedPayout;
        bool isActive;
    }

    struct Round {
        RoundState state;
        uint256 startTime;
        uint256 contributionDeadline;
        uint256 biddingDeadline;
        uint256 graceDeadline;
        uint256 potAmount;
        address winner;
        uint256 winningBid;
        uint256 surplus; // pot - winningBid, distributed to others
    }

    // ============ State Variables ============

    // Core parameters
    IERC20 public immutable token;
    ReputationRegistry public immutable reputationRegistry;
    address public immutable creator;
    uint256 public immutable contributionAmount;
    uint256 public immutable maxMembers;
    uint256 public immutable roundDuration; // Duration of contribution + bidding phase
    uint256 public immutable gracePeriod;   // Grace period for late payments (48 hours default)

    // State
    ROSCAState public state;
    uint256 public currentRound;
    uint256 public memberCount;

    // Members
    mapping(uint256 => Member) public members; // index => Member
    mapping(address => uint256) public memberIndex; // address => index (1-based, 0 = not member)
    mapping(address => bool) public isMember;

    // Rounds
    mapping(uint256 => Round) public rounds;

    // Contributions: round => member address => contributed
    mapping(uint256 => mapping(address => bool)) public hasContributed;

    // Bids: round => member address => bid amount
    mapping(uint256 => mapping(address => uint256)) public bids;

    // Track addresses that bid in current round for iteration
    mapping(uint256 => address[]) public roundBidders;

    // ============ Events ============

    event MemberJoined(address indexed member, uint256 collateral);
    event MemberLeft(address indexed member, uint256 collateralReturned);
    event ROSCAStarted(uint256 timestamp);
    event ROSCACancelled(uint256 timestamp);
    event ContributionMade(address indexed member, uint256 round, uint256 amount);
    event BidPlaced(address indexed member, uint256 round, uint256 bidAmount);
    event RoundSettled(uint256 indexed round, address winner, uint256 payout, uint256 surplus);
    event CollateralSlashed(address indexed member, uint256 amount, string reason);
    event ROSCACompleted(uint256 timestamp);
    event SurplusDistributed(uint256 round, uint256 totalSurplus, uint256 perMember);

    // ============ Modifiers ============

    modifier onlyCreator() {
        require(msg.sender == creator, "Only creator");
        _;
    }

    modifier onlyMember() {
        require(isMember[msg.sender], "Not a member");
        _;
    }

    modifier inState(ROSCAState _state) {
        require(state == _state, "Invalid state");
        _;
    }

    // ============ Constructor ============

    constructor(
        address _token,
        address _reputationRegistry,
        address _creator,
        uint256 _contributionAmount,
        uint256 _maxMembers,
        uint256 _roundDuration,
        uint256 _gracePeriod
    ) {
        require(_maxMembers >= 3 && _maxMembers <= 12, "Members must be 3-12");
        require(_contributionAmount > 0, "Contribution must be > 0");
        require(_roundDuration >= 1 hours, "Round duration too short");

        token = IERC20(_token);
        reputationRegistry = ReputationRegistry(_reputationRegistry);
        creator = _creator;
        contributionAmount = _contributionAmount;
        maxMembers = _maxMembers;
        roundDuration = _roundDuration;
        gracePeriod = _gracePeriod > 0 ? _gracePeriod : 48 hours;

        state = ROSCAState.PENDING;
    }

    // ============ Join / Leave ============

    /**
     * @notice Join the ROSCA by depositing collateral
     */
    function join() external inState(ROSCAState.PENDING) {
        require(!isMember[msg.sender], "Already a member");
        require(memberCount < maxMembers, "ROSCA full");

        // Calculate required collateral based on reputation
        uint256 totalObligation = contributionAmount * maxMembers;
        uint256 requiredCollateral = reputationRegistry.calculateCollateral(msg.sender, totalObligation);

        // Transfer collateral
        require(
            token.transferFrom(msg.sender, address(this), requiredCollateral),
            "Collateral transfer failed"
        );

        // Add member
        memberCount++;
        uint256 idx = memberCount;
        members[idx] = Member({
            addr: msg.sender,
            collateralDeposited: requiredCollateral,
            hasReceivedPayout: false,
            isActive: true
        });
        memberIndex[msg.sender] = idx;
        isMember[msg.sender] = true;

        emit MemberJoined(msg.sender, requiredCollateral);

        // Auto-start if full
        if (memberCount == maxMembers) {
            _startROSCA();
        }
    }

    /**
     * @notice Leave before ROSCA starts (get collateral back)
     */
    function leave() external inState(ROSCAState.PENDING) onlyMember {
        uint256 idx = memberIndex[msg.sender];
        Member storage member = members[idx];

        uint256 collateral = member.collateralDeposited;

        // Remove member
        member.isActive = false;
        isMember[msg.sender] = false;
        memberIndex[msg.sender] = 0;
        memberCount--;

        // Return collateral
        require(token.transfer(msg.sender, collateral), "Collateral return failed");

        emit MemberLeft(msg.sender, collateral);
    }

    /**
     * @notice Creator can start ROSCA manually if minimum members reached
     */
    function startROSCA() external onlyCreator inState(ROSCAState.PENDING) {
        require(memberCount >= 3, "Need at least 3 members");
        _startROSCA();
    }

    /**
     * @notice Creator can cancel ROSCA before it starts
     */
    function cancelROSCA() external onlyCreator inState(ROSCAState.PENDING) {
        state = ROSCAState.CANCELLED;

        // Return all collateral
        for (uint256 i = 1; i <= memberCount; i++) {
            Member storage member = members[i];
            if (member.isActive && member.collateralDeposited > 0) {
                token.transfer(member.addr, member.collateralDeposited);
                member.collateralDeposited = 0;
            }
        }

        emit ROSCACancelled(block.timestamp);
    }

    // ============ Contributions ============

    /**
     * @notice Contribute to the current round
     */
    function contribute() external onlyMember inState(ROSCAState.ACTIVE) {
        Round storage round = rounds[currentRound];
        require(
            round.state == RoundState.CONTRIBUTION || round.state == RoundState.GRACE_PERIOD,
            "Not contribution phase"
        );
        require(!hasContributed[currentRound][msg.sender], "Already contributed");

        // Check if in grace period
        bool isLate = round.state == RoundState.GRACE_PERIOD;

        // Transfer contribution
        require(
            token.transferFrom(msg.sender, address(this), contributionAmount),
            "Contribution failed"
        );

        hasContributed[currentRound][msg.sender] = true;
        round.potAmount += contributionAmount;

        // Record late payment if applicable
        if (isLate) {
            reputationRegistry.recordLatePayment(msg.sender);
        }

        emit ContributionMade(msg.sender, currentRound, contributionAmount);
    }

    // ============ Bidding ============

    /**
     * @notice Place a bid for the current round's payout
     * @param bidAmount How much you're willing to accept (lower = more aggressive)
     */
    function placeBid(uint256 bidAmount) external onlyMember inState(ROSCAState.ACTIVE) {
        Round storage round = rounds[currentRound];
        require(round.state == RoundState.BIDDING, "Not bidding phase");

        uint256 idx = memberIndex[msg.sender];
        Member storage member = members[idx];
        require(!member.hasReceivedPayout, "Already received payout");
        require(hasContributed[currentRound][msg.sender], "Must contribute first");

        uint256 maxPot = contributionAmount * memberCount;
        require(bidAmount > 0 && bidAmount <= maxPot, "Invalid bid amount");

        // Track if this is a new bidder
        if (bids[currentRound][msg.sender] == 0) {
            roundBidders[currentRound].push(msg.sender);
        }

        bids[currentRound][msg.sender] = bidAmount;

        emit BidPlaced(msg.sender, currentRound, bidAmount);
    }

    // ============ Round Management ============

    /**
     * @notice Advance to bidding phase (anyone can call after contribution deadline)
     */
    function advanceToBidding() external inState(ROSCAState.ACTIVE) {
        Round storage round = rounds[currentRound];
        require(round.state == RoundState.CONTRIBUTION, "Not in contribution phase");
        require(block.timestamp >= round.contributionDeadline, "Contribution phase not ended");

        // Check if all members contributed
        bool allContributed = true;
        for (uint256 i = 1; i <= memberCount; i++) {
            if (members[i].isActive && !hasContributed[currentRound][members[i].addr]) {
                allContributed = false;
                break;
            }
        }

        if (allContributed) {
            // Move directly to bidding
            round.state = RoundState.BIDDING;
        } else {
            // Start grace period
            round.state = RoundState.GRACE_PERIOD;
            round.graceDeadline = block.timestamp + gracePeriod;
        }
    }

    /**
     * @notice End grace period and handle defaults
     */
    function endGracePeriod() external inState(ROSCAState.ACTIVE) {
        Round storage round = rounds[currentRound];
        require(round.state == RoundState.GRACE_PERIOD, "Not in grace period");
        require(block.timestamp >= round.graceDeadline, "Grace period not ended");

        // Handle defaulters
        for (uint256 i = 1; i <= memberCount; i++) {
            Member storage member = members[i];
            if (member.isActive && !hasContributed[currentRound][member.addr]) {
                _handleDefault(i);
            }
        }

        // Move to bidding
        round.state = RoundState.BIDDING;
        round.biddingDeadline = block.timestamp + (roundDuration / 2);
    }

    /**
     * @notice Settle the current round (determine winner and distribute)
     */
    function settleRound() external inState(ROSCAState.ACTIVE) {
        Round storage round = rounds[currentRound];
        require(round.state == RoundState.BIDDING, "Not in bidding phase");
        require(block.timestamp >= round.biddingDeadline, "Bidding not ended");

        // Find lowest bid (winner)
        address winner;
        uint256 lowestBid = type(uint256).max;
        address[] storage bidders = roundBidders[currentRound];

        for (uint256 i = 0; i < bidders.length; i++) {
            address bidder = bidders[i];
            uint256 bid = bids[currentRound][bidder];
            uint256 idx = memberIndex[bidder];

            // Only consider active members who haven't received payout
            if (members[idx].isActive && !members[idx].hasReceivedPayout && bid < lowestBid) {
                lowestBid = bid;
                winner = bidder;
            }
        }

        // If no bids, pick first eligible member (rotation fallback)
        if (winner == address(0)) {
            for (uint256 i = 1; i <= memberCount; i++) {
                Member storage member = members[i];
                if (member.isActive && !member.hasReceivedPayout) {
                    winner = member.addr;
                    lowestBid = round.potAmount; // Full pot
                    break;
                }
            }
        }

        require(winner != address(0), "No eligible winner");

        // Mark winner as received
        uint256 winnerIdx = memberIndex[winner];
        members[winnerIdx].hasReceivedPayout = true;

        // Calculate surplus
        uint256 surplus = round.potAmount > lowestBid ? round.potAmount - lowestBid : 0;

        // Transfer payout to winner
        require(token.transfer(winner, lowestBid), "Payout failed");

        // Distribute surplus to other members who haven't received payout
        if (surplus > 0) {
            _distributeSurplus(surplus, winner);
        }

        round.winner = winner;
        round.winningBid = lowestBid;
        round.surplus = surplus;
        round.state = RoundState.SETTLED;

        emit RoundSettled(currentRound, winner, lowestBid, surplus);

        // Check if ROSCA is complete
        if (currentRound == memberCount) {
            _completeROSCA();
        } else {
            // Start next round
            currentRound++;
            _initializeRound(currentRound);
        }
    }

    // ============ View Functions ============

    /**
     * @notice Get current round details
     */
    function getCurrentRound() external view returns (Round memory) {
        return rounds[currentRound];
    }

    /**
     * @notice Get all bids for a round
     */
    function getRoundBids(uint256 roundNum) external view returns (address[] memory, uint256[] memory) {
        address[] storage bidders = roundBidders[roundNum];
        uint256[] memory bidAmounts = new uint256[](bidders.length);

        for (uint256 i = 0; i < bidders.length; i++) {
            bidAmounts[i] = bids[roundNum][bidders[i]];
        }

        return (bidders, bidAmounts);
    }

    /**
     * @notice Get member info by address
     */
    function getMember(address addr) external view returns (Member memory) {
        uint256 idx = memberIndex[addr];
        require(idx > 0, "Not a member");
        return members[idx];
    }

    /**
     * @notice Get all members
     */
    function getAllMembers() external view returns (Member[] memory) {
        Member[] memory allMembers = new Member[](memberCount);
        for (uint256 i = 1; i <= memberCount; i++) {
            allMembers[i - 1] = members[i];
        }
        return allMembers;
    }

    /**
     * @notice Check if user has contributed this round
     */
    function hasUserContributed(address user) external view returns (bool) {
        return hasContributed[currentRound][user];
    }

    /**
     * @notice Get user's bid for current round
     */
    function getUserBid(address user) external view returns (uint256) {
        return bids[currentRound][user];
    }

    /**
     * @notice Get ROSCA summary info
     */
    function getROSCAInfo() external view returns (
        ROSCAState _state,
        uint256 _currentRound,
        uint256 _totalRounds,
        uint256 _memberCount,
        uint256 _maxMembers,
        uint256 _contributionAmount,
        uint256 _potentialPot
    ) {
        return (
            state,
            currentRound,
            maxMembers, // total rounds = max members
            memberCount,
            maxMembers,
            contributionAmount,
            contributionAmount * memberCount
        );
    }

    // ============ Internal Functions ============

    function _startROSCA() internal {
        state = ROSCAState.ACTIVE;
        currentRound = 1;
        _initializeRound(1);
        emit ROSCAStarted(block.timestamp);
    }

    function _initializeRound(uint256 roundNum) internal {
        rounds[roundNum] = Round({
            state: RoundState.CONTRIBUTION,
            startTime: block.timestamp,
            contributionDeadline: block.timestamp + (roundDuration / 2),
            biddingDeadline: block.timestamp + roundDuration,
            graceDeadline: 0,
            potAmount: 0,
            winner: address(0),
            winningBid: 0,
            surplus: 0
        });
    }

    function _handleDefault(uint256 memberIdx) internal {
        Member storage member = members[memberIdx];

        // Slash collateral to cover contribution
        uint256 slashAmount = contributionAmount;
        if (member.collateralDeposited >= slashAmount) {
            member.collateralDeposited -= slashAmount;
            rounds[currentRound].potAmount += slashAmount;
            hasContributed[currentRound][member.addr] = true; // Mark as covered
        } else {
            // Not enough collateral - slash what's available and kick
            rounds[currentRound].potAmount += member.collateralDeposited;
            member.collateralDeposited = 0;
            member.isActive = false;
        }

        // Record default in reputation
        reputationRegistry.recordDefault(member.addr);

        emit CollateralSlashed(member.addr, slashAmount, "Missed contribution");
    }

    function _distributeSurplus(uint256 surplus, address excludeWinner) internal {
        // Count eligible recipients (active, haven't received payout, not winner)
        uint256 eligibleCount = 0;
        for (uint256 i = 1; i <= memberCount; i++) {
            Member storage member = members[i];
            if (member.isActive && !member.hasReceivedPayout && member.addr != excludeWinner) {
                eligibleCount++;
            }
        }

        if (eligibleCount == 0) return;

        uint256 perMember = surplus / eligibleCount;

        for (uint256 i = 1; i <= memberCount; i++) {
            Member storage member = members[i];
            if (member.isActive && !member.hasReceivedPayout && member.addr != excludeWinner) {
                token.transfer(member.addr, perMember);
            }
        }

        emit SurplusDistributed(currentRound, surplus, perMember);
    }

    function _completeROSCA() internal {
        state = ROSCAState.COMPLETED;

        // Return remaining collateral and update reputation
        for (uint256 i = 1; i <= memberCount; i++) {
            Member storage member = members[i];
            if (member.isActive) {
                // Return collateral
                if (member.collateralDeposited > 0) {
                    token.transfer(member.addr, member.collateralDeposited);
                    member.collateralDeposited = 0;
                }

                // Update reputation
                uint256 savedAmount = contributionAmount * memberCount;
                if (member.addr == creator) {
                    reputationRegistry.recordCreatorCompletion(member.addr, savedAmount);
                } else {
                    reputationRegistry.recordCompletion(member.addr, savedAmount);
                }
            }
        }

        emit ROSCACompleted(block.timestamp);
    }
}
