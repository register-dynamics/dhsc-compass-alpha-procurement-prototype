import { EvidenceCard } from "../evidenceCard.js";

export interface ProductTrusts {
  aggregationId: number;
  aggregationName: string;
  evidenceCards: (EvidenceCard & { href: null | string })[];
  supplierName: string;
}
