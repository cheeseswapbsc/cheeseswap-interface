export const HOTS_FARM_CHAIN_ID = 56

export const HOTS_FARM_MASTER_CHEF = '0x0093D493BB6fB0a4dCb76e636e8a350ACc7f5167'

export const HOTS_FARM_TOKEN_ADDRESSES = {
  HOTS: '0x793766efcA4CEF8c55EE950E759AD6FF73D49c09',
  WBNB: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
  BUSD: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56',
  USDT: '0x55d398326f99059fF775485246999027B3197955',
  USDC: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
  CHS: '0xaDD8A06fd58761A5047426e160B2B88AD3B9D464',
  KP3RB: '0x5EA29eEe799aA7cC379FdE5cf370BC24f2Ea7c81',
  DAI: '0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3'
} as const

export interface HotsFarmConfig {
  pid: number
  pair: string
  fallbackSymbols: readonly [string, string]
}

export const HOTS_FARM_POOLS: HotsFarmConfig[] = [
  { pid: 4, pair: '0xCF33801D538C7895c4405D13E801Af6F3C6fCEF8', fallbackSymbols: ['HOTS', 'WBNB'] },
  { pid: 14, pair: '0xb0694Cda0e4644dF144eb8e7F1a6A2e54C831bed', fallbackSymbols: ['DOGEK', 'KSHIB'] },
  { pid: 13, pair: '0xe05207A432f6B06Fe9f78B598c1f890b260Dec45', fallbackSymbols: ['KP3RB', 'CHS'] },
  { pid: 9, pair: '0xF455f6f7988B752F75488E2CCcC030346d0Cac72', fallbackSymbols: ['BUSD', 'WBNB'] },
  { pid: 8, pair: '0x2113bA4000d8a0B201C3e916E63Fe0DCDfBe476a', fallbackSymbols: ['KP3RB', 'WBNB'] },
  { pid: 10, pair: '0x578e8CEc62666D2750D92EcC70bE0961FF3Ab269', fallbackSymbols: ['USDC', 'WBNB'] },
  { pid: 6, pair: '0xA457b4dBC29bb20482Ecd2DEB8D41B154445d50d', fallbackSymbols: ['KP3RB', 'BUSD'] },
  { pid: 11, pair: '0xcfD63197d764cd70d07bB607e6367Ae0E869BaDD', fallbackSymbols: ['WBNB', 'USDT'] },
  { pid: 7, pair: '0x51A162dd678d75C269Ef6680193C019e0B4Bda7E', fallbackSymbols: ['CHS', 'WBNB'] },
  { pid: 12, pair: '0x89D20Dcda1DC49F47BcDA00C3b84Fe30AC3d127b', fallbackSymbols: ['DAI', 'WBNB'] }
]

export const HOTS_FARM_BLOCKS_PER_YEAR = 10_512_000
