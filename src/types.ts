import * as d3 from 'd3';

export interface TransferEvent {
  from: string;
  to: string;
  value: bigint;
  transactionHash: string;
  blockNumber: number;
  timestamp?: number;
}

export interface Node extends d3.SimulationNodeDatum {
  id: string;
  label: string;
  isCentral?: boolean;
  type?: 'address' | 'contract';
}

export interface Link extends d3.SimulationLinkDatum<Node> {
  source: string | Node;
  target: string | Node;
  value: bigint;
  count: number;
  label: string;
}

export interface GraphData {
  nodes: Node[];
  links: Link[];
}
