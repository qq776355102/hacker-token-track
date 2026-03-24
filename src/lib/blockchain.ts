import { ethers, JsonRpcProvider, Contract, formatUnits } from 'ethers';
import { TransferEvent } from '../types';

const ERC20_ABI = [
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function name() view returns (string)"
];

export class BlockchainService {
  private provider: JsonRpcProvider;

  constructor(rpcUrl: string) {
    this.provider = new JsonRpcProvider(rpcUrl);
  }

  async getBlockRange(startTime: Date, endTime: Date): Promise<[number, number]> {
    const latestBlock = await this.provider.getBlock('latest');
    if (!latestBlock) throw new Error("Could not fetch latest block");

    const currentTimestamp = Number(latestBlock.timestamp);
    const currentBlockNumber = latestBlock.number;

    const startTimestamp = Math.floor(startTime.getTime() / 1000);
    const endTimestamp = Math.floor(endTime.getTime() / 1000);

    // Estimate block numbers based on 2s block time
    const startBlock = currentBlockNumber - Math.floor((currentTimestamp - startTimestamp) / 2);
    const endBlock = currentBlockNumber - Math.floor((currentTimestamp - endTimestamp) / 2);

    return [Math.max(0, startBlock), Math.min(currentBlockNumber, endBlock)];
  }

  async fetchTokenMetadata(tokenAddress: string) {
    const contract = new Contract(tokenAddress, ERC20_ABI, this.provider);
    const [decimals, symbol, name] = await Promise.all([
      contract.decimals(),
      contract.symbol(),
      contract.name()
    ]);
    return { decimals: Number(decimals), symbol, name };
  }

  async fetchTransfers(
    tokenAddress: string,
    userAddress: string,
    fromBlock: number,
    toBlock: number
  ): Promise<TransferEvent[]> {
    const contract = new Contract(tokenAddress, ERC20_ABI, this.provider);
    
    // Fetch transfers where user is sender
    const sentFilter = contract.filters.Transfer(userAddress, null);
    // Fetch transfers where user is recipient
    const receivedFilter = contract.filters.Transfer(null, userAddress);

    const [sentLogs, receivedLogs] = await Promise.all([
      contract.queryFilter(sentFilter, fromBlock, toBlock),
      contract.queryFilter(receivedFilter, fromBlock, toBlock)
    ]);

    const allLogs = [...sentLogs, ...receivedLogs];
    
    return allLogs.map((log: any) => ({
      from: log.args[0],
      to: log.args[1],
      value: log.args[2],
      transactionHash: log.transactionHash,
      blockNumber: log.blockNumber
    }));
  }
}
