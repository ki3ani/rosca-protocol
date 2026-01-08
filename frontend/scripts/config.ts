/**
 * ROSCA Simulator Configuration
 *
 * This file contains contract addresses and ABIs for the simulator.
 */

export const CONFIG = {
  // Sepolia RPC URL - use public endpoint or your own
  RPC_URL: process.env.RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com',

  // Contract addresses on Sepolia (Testnet)
  // NOTE: For mainnet, replace MockMNEE with official MNEE: 0x8ccedbAe4916b79da7F3F612EfB2EB93A2bFD6cF
  contracts: {
    MockMNEE: '0x51CE39df3fd071F411cA107d4adb428F2A688E2b' as `0x${string}`,
    ReputationRegistry: '0x19b4B1D19C2900dBf6Ef5035F1a34Ba32A9FCB34' as `0x${string}`,
    ROSCAFactory: '0xD53725051cd36656966f024f239f9222A7Ba03aB' as `0x${string}`,
  },

  // Simulation parameters
  simulation: {
    // Number of bot wallets to create
    numBots: 5,

    // MNEE tokens to mint per bot (in base units, 2 decimals)
    tokensPerBot: 10000_00n, // 10,000 MNEE

    // Contribution amounts for ROSCAs (randomized from this range)
    contributionRange: { min: 10_00n, max: 100_00n }, // 10-100 MNEE

    // Max members range
    maxMembersRange: { min: 3, max: 6 },

    // Round duration in seconds
    roundDuration: 86400, // 1 day (contract minimum)

    // Grace period in seconds
    gracePeriod: 3600, // 1 hour

    // Interval between bot actions (ms)
    actionInterval: 10000, // 10 seconds
  },
};

// ABIs (simplified for what we need)
export const MockMNEE_ABI = [
  {
    inputs: [{ name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }],
    name: 'mint',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }],
    name: 'mintTokens',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'spender', type: 'address' }, { name: 'value', type: 'uint256' }],
    name: 'approve',
    outputs: [{ type: 'bool' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'account', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'decimals',
    outputs: [{ type: 'uint8' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

export const ROSCAFactory_ABI = [
  {
    inputs: [
      { name: 'contributionAmount', type: 'uint256' },
      { name: 'maxMembers', type: 'uint256' },
      { name: 'roundDuration', type: 'uint256' },
      { name: 'gracePeriod', type: 'uint256' },
    ],
    name: 'createROSCA',
    outputs: [{ name: 'roscaAddress', type: 'address' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'getAllROSCAs',
    outputs: [{ type: 'address[]' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'getJoinableROSCAs',
    outputs: [{ type: 'address[]' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'getTotalROSCAs',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

export const ROSCA_ABI = [
  {
    inputs: [],
    name: 'join',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'contribute',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: 'bidAmount', type: 'uint256' }],
    name: 'placeBid',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'settleRound',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'startROSCA',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'advanceToBidding',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'getROSCAInfo',
    outputs: [
      { name: '_state', type: 'uint8' },
      { name: '_currentRound', type: 'uint256' },
      { name: '_totalRounds', type: 'uint256' },
      { name: '_memberCount', type: 'uint256' },
      { name: '_maxMembers', type: 'uint256' },
      { name: '_contributionAmount', type: 'uint256' },
      { name: '_potentialPot', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'getCurrentRound',
    outputs: [{
      components: [
        { name: 'state', type: 'uint8' },
        { name: 'startTime', type: 'uint256' },
        { name: 'contributionDeadline', type: 'uint256' },
        { name: 'biddingDeadline', type: 'uint256' },
        { name: 'graceDeadline', type: 'uint256' },
        { name: 'potAmount', type: 'uint256' },
        { name: 'winner', type: 'address' },
        { name: 'winningBid', type: 'uint256' },
        { name: 'surplus', type: 'uint256' },
      ],
      type: 'tuple',
    }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'user', type: 'address' }],
    name: 'hasUserContributed',
    outputs: [{ type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'addr', type: 'address' }],
    name: 'isMember',
    outputs: [{ type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'contributionAmount',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'memberCount',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'maxMembers',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'state',
    outputs: [{ type: 'uint8' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'user', type: 'address' }],
    name: 'getMember',
    outputs: [{
      components: [
        { name: 'addr', type: 'address' },
        { name: 'collateralDeposited', type: 'uint256' },
        { name: 'hasReceivedPayout', type: 'bool' },
        { name: 'isActive', type: 'bool' },
      ],
      type: 'tuple',
    }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'creator',
    outputs: [{ type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;
