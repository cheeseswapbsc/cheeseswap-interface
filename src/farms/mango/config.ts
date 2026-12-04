export const MANGO_FARM_CHAIN_ID = 56

export const MANGO_FARM_MASTER_CHEF = '0xB8c0B207a2eC0FB7011FAF2F5d7Fb98D2222fF98'

export const MANGO_FARM_TOKEN_ADDRESSES = {
  MANGO: '0x3D29cdB00CB183a0aEcEEa4fB73F55E1450af3d4',
  WBNB: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
  BUSD: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56',
  USDT: '0x55d398326f99059fF775485246999027B3197955',
  CHS: '0xaDD8A06fd58761A5047426e160B2B88AD3B9D464',
  PIZZA: '0x2cc26dd730F548dc4ac291ae7D84a0C96980d2cB',
  KITTY: '0x5b4963B964bAc5C2Db83e53ffFe46E0cb83a1346',
  PUP: '0x74E39070a40ce9eD64dC60CE51127b9394711EE2',
  ETH: '0x2170Ed0880ac9A755fd29B2688956BD959F933F8'
} as const

export type MangoFarmTokenSymbol = keyof typeof MANGO_FARM_TOKEN_ADDRESSES

interface MangoLpFarmConfig {
  kind: 'lp'
  pid: number
  pair: string
  tokens: readonly [MangoFarmTokenSymbol, MangoFarmTokenSymbol]
}

interface MangoSingleTokenFarmConfig {
  kind: 'single'
  pid: number
  token: 'MANGO' | 'KITTY'
}

export type MangoFarmConfig = MangoLpFarmConfig | MangoSingleTokenFarmConfig

export const MANGO_FARM_POOLS: MangoFarmConfig[] = [
  { kind: 'lp', pid: 0, pair: '0xE5fE53149A278aF40ACb04334c4140eE7444BE4B', tokens: ['MANGO', 'BUSD'] },
  { kind: 'lp', pid: 1, pair: '0xB0361a92E2646F9F11f1670484f09D585fe4a419', tokens: ['MANGO', 'WBNB'] },
  { kind: 'lp', pid: 18, pair: '0xc4b3561619d37Bf1c44e303e480F14f7b9A34C4e', tokens: ['KITTY', 'MANGO'] },
  { kind: 'lp', pid: 21, pair: '0x8E1D5fD5c3c390877615366398bF8B1C85dE8ACd', tokens: ['PUP', 'MANGO'] },
  { kind: 'lp', pid: 10, pair: '0x4aB5135A7f7A814a67a3F0638e42F55C7caE2F69', tokens: ['MANGO', 'USDT'] },
  { kind: 'lp', pid: 4, pair: '0xF63c29444fdE98d8227088Cd4AEb48E33B6b0000', tokens: ['MANGO', 'CHS'] },
  { kind: 'lp', pid: 5, pair: '0x80bEC1095372cE1A01e3ACd2A5B5eC3140DdFA20', tokens: ['MANGO', 'PIZZA'] },
  { kind: 'lp', pid: 2, pair: '0xF455f6f7988B752F75488E2CCcC030346d0Cac72', tokens: ['WBNB', 'BUSD'] },
  { kind: 'lp', pid: 6, pair: '0x7d1a03b432c5f04A426F4Eaf41037fe8Dd695b89', tokens: ['ETH', 'BUSD'] },
  { kind: 'lp', pid: 7, pair: '0xcfD63197d764cd70d07bB607e6367Ae0E869BaDD', tokens: ['USDT', 'WBNB'] },
  { kind: 'single', pid: 11, token: 'MANGO' },
  { kind: 'single', pid: 20, token: 'KITTY' }
]

export const MANGO_FARM_BLOCKS_PER_YEAR = 10_512_000
