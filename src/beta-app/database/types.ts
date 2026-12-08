/* eslint-disable perfectionist/sort-modules */
/* eslint-disable perfectionist/sort-interfaces */
import { Generated, Selectable } from "kysely";

import type { EvidenceContact } from "../models/evidenceContact.js";
export interface Database {
  contacts: ContactTable;
  aggregation_evidence: AggregationEvidenceTable;
  evidence_type: EvidenceTypeTable;
  evidence: EvidenceTable;
  document_type: DocumentTypeTable;
  documents: DocumentTable;
  organisation_details: OrganisationDetailsTable;
  evidence_contacts: EvidenceContactsTable;
  aggregation_evidence_useful: AggregationEvidenceUsefulTable;
  search: SearchTable;
  aggregation_search: AggregationSearchTable;
  device_type_search: DeviceTypeSearchTable;
  users: UserTable;
  organisation_user: OrganisationUserTable;
  organisation_contact: OrganisationContactTable;
  organisations: OrganisationsTable;

  // external schema
  gmdn_category: GmdnCategoryTable;
  gmdn_category_term: GmdnCategoryTermTable;
  gmdn_term: GmdnTermTable;
  device_type: DeviceTypeTable;
  aggregation: AggregationTable;
  products: ProductTable;
  atamis_contracts: AtamisContractTable;
  atamis_to_gmdn: AtamisToGmdnMappingTable;
  contracts_to_mhra_manufacturers: ContractToManufacturerTable;
  manufacturers: ManufacturerTable;
}

export type Contact = Selectable<ContactTable>;

export interface ContactTable {
  contactId: Generated<number>;
  title: null | string;
  givenName: string;
  surname: string;
  email: null | string;
  phoneNo: null | string;
  role: string;
  userId: null | number;
}

export type AggregationEvidence = Selectable<AggregationEvidenceTable>;

// Evidence added to a branded device has an aggregationId. Evidence added at
// Supplier + Device Type level doesn't. Every link has the supplier and device
// type (GMDN code), so evidence on a branded device can also be found from its
// Supplier + Device Type.
export interface AggregationEvidenceTable {
  aggregationEvidenceId: Generated<number>;
  evidenceId: number;
  manufacturerId: number;
  // Null only for a branded device whose device type has no GMDN code
  gmdnCode: null | number;
  aggregationId: null | number;
}

export type EvidenceType = Selectable<EvidenceTypeTable>;

export interface EvidenceTypeTable {
  typeOfEvidenceId: number;
  typeOfEvidenceDesc: string;
}

export type Evidence = Selectable<EvidenceTable>;

export interface EvidenceTable {
  evidenceId: Generated<number>;
  createdAt: Generated<Date> | null;
  modifiedAt: Date | null;
  assessmentDate: null | string;
  rating: null | string;
  ratingType: null | string;
  organisationId: number;
  procured: boolean | null;
  wardDepartment: null | string;
  summary: null | string;
  typeOfEvidenceId: number;

  // Utility prop for documents
  documents: Document[] | null;

  // Utility prop for usefulness
  markedUseful: null | number;
  totalUsefulCount: null | number;

  // Utility prop for contacts
  contacts: EvidenceContact[] | null;
}

export type DocumentType = Selectable<DocumentTypeTable>;

export interface DocumentTypeTable {
  typeOfDocId: number;
  typeOfDocDesc: string;
}

export type Document = Selectable<DocumentTable>;

export interface DocumentTable {
  documentId: number;
  evidenceId: number;
  uploadDate: string;
  expiryDate: string;
  typeOfDocId: number;
  organisationId: number;
  urlDirectory: string;
}

export type EvidenceContacts = Selectable<EvidenceContactsTable>;

export interface EvidenceContactsTable {
  evidenceId: number;
  contactId: number;
  discussImplementation: boolean;
  discussTraining: boolean;
  discussOutcomes: boolean;
  discussPharmacyIntegration: boolean;
  discussBusinessCase: boolean;
  discussRealWorldUse: boolean;
  discussEhrIntegration: boolean;
}

export type AggregationEvidenceUseful =
  Selectable<AggregationEvidenceUsefulTable>;

export interface AggregationEvidenceUsefulTable {
  aggregationEvidenceId: number;
  userId: number;
  dateMarkedUseful: Generated<Date>;
}

export type Search = Selectable<SearchTable>;

export interface SearchTable {
  gmdnName: string;
  productName: string;
  model: string;
  productId: number;
  searchDoc: string;
  manufacturer: string;

  // Temp hardcoded properties
  excluded: number;
  procured: number;
  under_review: number;
  checked: boolean;

  // FTS5 virtual table column for MATCH
  search: string;
}

export type AggregationSearch = Selectable<AggregationSearchTable>;

export interface AggregationSearchTable {
  aggregationId: number;
  aggregationName: string;
  manufacturerName: null | string;
  manufacturerCountry: null | string;
  aggregationType: null | string;
  productCount: number;
  productNames: string[];
  models: string[];
  productCodes: string[];
  gmdnCodes: number[];
  gmdnNames: string[];
  types: string[];
  searchDoc: string;
}

export type DeviceTypeSearch = Selectable<DeviceTypeSearchTable>;

export interface DeviceTypeSearchTable {
  gmdnCode: number;
  gmdnTermName: string;
  manufacturerId: number;
  manufacturerName: string;
  // Number of the supplier's aggregations of this device type
  deviceCount: number;
  searchDoc: string;
}

export type User = Selectable<UserTable>;

export interface UserTable {
  id: Generated<number>;
  username: string;
  passwordHash: string;
  oidcSubject: string;
  givenName: string;
  lastName: string;
  createdAt: Generated<Date>;
  modifiedAt: Date;
}

export type OrganisationDetails = Selectable<OrganisationDetailsTable>;

export interface OrganisationDetailsTable {
  organisationId: number;
  organisationName: string;
  organisationCategoryName: string;
  organisationTypeName: string;
}

export type OrganisationUser = Selectable<OrganisationUserTable>;

export interface OrganisationUserTable {
  organisationId: number;
  userId: number;
  createdAt: Generated<Date>;
}

export type OrganisationContact = Selectable<OrganisationContactTable>;

export interface OrganisationContactTable {
  organisationId: number;
  contactId: number;
}

export type Organisations = Selectable<OrganisationsTable>;

export interface OrganisationsTable {
  organisationId: number;
  organisationName: string;
}

export type GmdnCategory = Selectable<GmdnCategoryTable>;

export interface GmdnCategoryTable {
  nodeId: Generated<number>;
  categoryCode: null | string;
  name: string;
  definition: string;
  parentId: null | number;
  topId: null | number;
}

export type GmdnCategoryTerm = Selectable<GmdnCategoryTermTable>;

export interface GmdnCategoryTermTable {
  categoryCode: string;
  termCode: number;
}

export type GmdnTerm = Selectable<GmdnTermTable>;

export interface GmdnTermTable {
  gmdnCode: number;
  gmdnTermName: string;
}

export type DeviceType = Selectable<DeviceTypeTable>;

export interface DeviceTypeTable {
  deviceId: number;
  gmdnCode: null | number;
  deviceRiskSubType: null | string;
  deviceTypeCode: string;
  deviceTypeName: string;
  manufacturerId: number;
}

export type Product = Selectable<ProductTable>;

export interface ProductTable {
  productId: number;
  udiNumber: null | number;
  deviceId: number;
  isModel: null | number;
  brandTradeName: null | string;
  model: null | string;
  productCode: null | string;
  manufacturerId: number;
  aggregationId: number;
}

export type Aggregation = Selectable<AggregationTable>;

export interface AggregationTable {
  aggregationId: number;
  deviceId: number;
  manufacturerId: number;
  aggregationName: null | string;
  aggregationType: null | string;
}

export type AtamisContract = Selectable<AtamisContractTable>;

export interface AtamisContractTable {
  contractRef: string;
  contractName: string;
  description: null | string;
  owner: string;
  procurementDeliveryLead: null | string;
  status: string;
  supplier: string;
  companyRegestrationNumber: null | string;
  duns: null | number;
  contractingAuthority: string;
  businessUnit: null | string;
  primaryCategory: string;
  secondaryCategory: null | string;
  startDate: Date;
  endDate: Date | null;
  contractFinderUrl: null | string;
}

export type AtamisToGmdnMapping = Selectable<AtamisToGmdnMappingTable>;

export interface AtamisToGmdnMappingTable {
  atamisRef: string;
  gmdnCode: number;
}

// Which MHRA manufacturer each Atamis contract is with. Atamis records the
// supplier as free text, so this is matched up when the data is loaded.
export type ContractToManufacturer = Selectable<ContractToManufacturerTable>;

export interface ContractToManufacturerTable {
  contractRef: string;
  manufacturerId: number;
}

export type Manufacturer = Selectable<ManufacturerTable>;

export interface ManufacturerTable {
  manufacturerId: number;
  manOrganisationName: string;
  manCountry: null | string;
  manOrganisationType: null | string;
  // TODO: This is typoed, we need to change it in the external schema
  companyRegestrationNumber: null | string;
}
