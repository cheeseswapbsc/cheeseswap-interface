export const MANGO_MASTER_CHEF_ABI = [
  'function totalAllocPoint() view returns (uint256)',
  'function mangoPerBlock() view returns (uint256)',
  'function poolInfo(uint256 pid) view returns (address lpToken, uint256 allocPoint, uint256 lastRewardBlock, uint256 accMangoPerShare, uint16 depositFeeBP)',
  'function userInfo(uint256 pid, address user) view returns (uint256 amount, uint256 rewardDebt)',
  'function pendingMango(uint256 pid, address user) view returns (uint256)',
  'function deposit(uint256 pid, uint256 amount)',
  'function withdraw(uint256 pid, uint256 amount)'
]
