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

  async getBlockRange(startTime: Date, endTime: Date): Promise<[number, number, number]> {
    const latestBlock = await this.provider.getBlock('latest');
    if (!latestBlock) throw new Error("Could not fetch latest block");

    const currentTimestamp = Number(latestBlock.timestamp);
    const currentBlockNumber = latestBlock.number;

    const startTimestamp = Math.floor(startTime.getTime() / 1000);
    const endTimestamp = Math.floor(endTime.getTime() / 1000);

    // Estimate block numbers based on ~2.1s block time for Polygon
    // If startTimestamp is in the future, it will be capped by currentBlockNumber later
    const startBlock = currentBlockNumber - Math.floor((currentTimestamp - startTimestamp) / 2.1);
    const endBlock = currentBlockNumber - Math.floor((currentTimestamp - endTimestamp) / 2.1);

    const finalStart = Math.max(0, startBlock);
    const finalEnd = Math.min(currentBlockNumber, endBlock);

    return [finalStart, finalEnd, currentBlockNumber];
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

  private async queryFilterWithRetry(contract: Contract, filter: any, fromBlock: number, toBlock: number, retries = 3): Promise<any[]> {
    for (let i = 0; i < retries; i++) {
      try {
        return await contract.queryFilter(filter, fromBlock, toBlock);
      } catch (error: any) {
        const isTimeout = error.message?.toLowerCase().includes('timeout') || error.code === -32002;
        if (isTimeout && i < retries - 1) {
          const delay = Math.pow(2, i) * 1000;
          console.warn(`RPC Timeout. Retrying in ${delay}ms... (Attempt ${i + 1}/${retries})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        throw error;
      }
    }
    return [];
  }

  async fetchTransfers(
    tokenAddress: string,
    userAddress: string,
    fromBlock: number,
    toBlock: number,
    batchSize: number = 5000,
    onProgress?: (current: number) => void
  ): Promise<TransferEvent[]> {
    const contract = new Contract(tokenAddress, ERC20_ABI, this.provider);
    
    // Fetch transfers where user is sender
    const sentFilter = contract.filters.Transfer(userAddress, null);
    // Fetch transfers where user is recipient
    const receivedFilter = contract.filters.Transfer(null, userAddress);

    let allLogs: any[] = [];
    let currentFrom = fromBlock;

    while (currentFrom <= toBlock) {
      const currentTo = Math.min(currentFrom + batchSize - 1, toBlock);
      
      try {
        // Run sequentially if timeout is a concern, but let's try parallel with retry first
        const [sentLogs, receivedLogs] = await Promise.all([
          this.queryFilterWithRetry(contract, sentFilter, currentFrom, currentTo),
          this.queryFilterWithRetry(contract, receivedFilter, currentFrom, currentTo)
        ]);

        allLogs = [...allLogs, ...sentLogs, ...receivedLogs];
        
        if (onProgress) {
          onProgress(currentTo);
        }
        
        currentFrom = currentTo + 1;
      } catch (error: any) {
        console.error(`Failed to fetch logs for block range ${currentFrom}-${currentTo}:`, error);
        throw error;
      }
    }
    
    return allLogs.map((log: any) => ({
      from: log.args[0],
      to: log.args[1],
      value: log.args[2],
      transactionHash: log.transactionHash,
      blockNumber: log.blockNumber
    }));
  }
}
