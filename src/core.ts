import type { FetchText } from './types.js';

export const REPO = 'ebi-ena-nucleotide-genomics-mcp';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=gh.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

const API_BASE = 'https://www.ebi.ac.uk/ena/portal/api';

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

function clampLimit(n: number | undefined, def = 10, max = 30): number {
  if (n === undefined || Number.isNaN(n)) return def;
  return Math.max(1, Math.min(max, Math.floor(n)));
}

function sanitizeValue(raw: string): string {
  return String(raw ?? '').replace(/["\\]/g, ' ').trim();
}

export function normalizeTaxId(raw: string): string {
  const s = String(raw ?? '').trim();
  if (!/^\d{1,10}$/.test(s)) {
    throw new InputError(`Invalid NCBI taxonomy ID "${raw}". Expected digits like "9606" for Homo sapiens.`);
  }
  return s;
}

export function normalizeStudyAccession(raw: string): string {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!/^(PRJ[EDN][A-Z]\d+|[EDS]RP\d+)$/.test(s)) {
    throw new InputError(`Invalid ENA study accession "${raw}". Expected format like "PRJEB2445" or "SRP000001".`);
  }
  return s;
}

async function queryEna(
  fetchText: FetchText,
  result: string,
  query: string,
  fields: string[],
  limit: number
): Promise<Record<string, string>[]> {
  const params = new URLSearchParams({
    result,
    query,
    fields: fields.join(','),
    limit: String(limit),
    format: 'json',
  });
  const text = await fetchText(`${API_BASE}/search?${params.toString()}`, { cacheTtl: 600 });
  if (!text.trim()) return [];
  const parsed = JSON.parse(text);
  return Array.isArray(parsed) ? parsed : [];
}

export async function searchEnaStudies(
  fetchText: FetchText,
  args: { taxonomy_id?: string; study_accession?: string; keyword?: string; limit?: number }
) {
  const clauses: string[] = [];
  if (args.taxonomy_id) clauses.push(`tax_eq(${normalizeTaxId(args.taxonomy_id)})`);
  if (args.study_accession) clauses.push(`study_accession="${normalizeStudyAccession(args.study_accession)}"`);
  if (args.keyword) {
    const kw = sanitizeValue(args.keyword);
    if (kw.length < 2) throw new InputError('Keyword must be at least 2 characters.');
    clauses.push(`study_title="*${kw}*"`);
  }
  if (clauses.length === 0) {
    throw new InputError('Provide at least one filter: taxonomy_id, study_accession, or keyword.');
  }
  const limit = clampLimit(args.limit, 10, 30);
  const query = clauses.join(' AND ');
  const rows = await queryEna(
    fetchText,
    'study',
    query,
    ['study_accession', 'secondary_study_accession', 'study_title', 'center_name', 'first_public', 'tax_id', 'scientific_name'],
    limit
  );
  const studies = rows.map((r) => ({
    study_accession: r.study_accession ?? '',
    secondary_study_accession: r.secondary_study_accession || null,
    title: r.study_title ?? '',
    center_name: r.center_name || null,
    first_public: r.first_public || null,
    tax_id: r.tax_id || null,
    scientific_name: r.scientific_name || null,
    ena_url: r.study_accession ? `https://www.ebi.ac.uk/ena/browser/view/${r.study_accession}` : null,
  }));
  return {
    summary: `Found ${studies.length} ENA sequencing studies for query (${query}).`,
    query,
    returned: studies.length,
    studies,
  };
}

export async function searchEnaSamples(
  fetchText: FetchText,
  args: { study_accession?: string; taxonomy_id?: string; scientific_name?: string; limit?: number }
) {
  const clauses: string[] = [];
  if (args.study_accession) clauses.push(`study_accession="${normalizeStudyAccession(args.study_accession)}"`);
  if (args.taxonomy_id) clauses.push(`tax_eq(${normalizeTaxId(args.taxonomy_id)})`);
  if (args.scientific_name) {
    const sn = sanitizeValue(args.scientific_name);
    if (sn.length < 2) throw new InputError('scientific_name must be at least 2 characters.');
    clauses.push(`scientific_name="${sn}"`);
  }
  if (clauses.length === 0) {
    throw new InputError('Provide at least one filter: study_accession, taxonomy_id, or scientific_name.');
  }
  const limit = clampLimit(args.limit, 10, 30);
  const query = clauses.join(' AND ');
  const rows = await queryEna(
    fetchText,
    'sample',
    query,
    ['sample_accession', 'secondary_sample_accession', 'scientific_name', 'tax_id', 'description', 'collection_date', 'country'],
    limit
  );
  const samples = rows.map((r) => ({
    sample_accession: r.sample_accession ?? '',
    secondary_sample_accession: r.secondary_sample_accession || null,
    scientific_name: r.scientific_name || null,
    tax_id: r.tax_id || null,
    description: r.description || null,
    collection_date: r.collection_date || null,
    country: r.country || null,
    ena_url: r.sample_accession ? `https://www.ebi.ac.uk/ena/browser/view/${r.sample_accession}` : null,
  }));
  return {
    summary: `Found ${samples.length} ENA biological samples for query (${query}).`,
    query,
    returned: samples.length,
    samples,
  };
}

export async function searchEnaAssemblies(
  fetchText: FetchText,
  args: { taxonomy_id?: string; assembly_name?: string; accession?: string; limit?: number }
) {
  const clauses: string[] = [];
  if (args.taxonomy_id) clauses.push(`tax_eq(${normalizeTaxId(args.taxonomy_id)})`);
  if (args.accession) {
    const acc = String(args.accession).trim().toUpperCase();
    if (!/^GCA_\d{9}(\.\d+)?$/.test(acc)) {
      throw new InputError(`Invalid assembly accession "${args.accession}". Expected format like "GCA_000001405".`);
    }
    clauses.push(`accession="${acc.split('.')[0]}"`);
  }
  if (args.assembly_name) {
    const name = sanitizeValue(args.assembly_name);
    if (name.length < 2) throw new InputError('assembly_name must be at least 2 characters.');
    clauses.push(`assembly_name="*${name}*"`);
  }
  if (clauses.length === 0) {
    throw new InputError('Provide at least one filter: taxonomy_id, assembly_name, or accession.');
  }
  const limit = clampLimit(args.limit, 10, 30);
  const query = clauses.join(' AND ');
  const rows = await queryEna(
    fetchText,
    'assembly',
    query,
    ['accession', 'version', 'assembly_name', 'scientific_name', 'tax_id', 'assembly_level', 'last_updated'],
    limit
  );
  const assemblies = rows.map((r) => ({
    accession: r.accession ?? '',
    version: r.version || null,
    assembly_name: r.assembly_name || null,
    scientific_name: r.scientific_name || null,
    tax_id: r.tax_id || null,
    assembly_level: r.assembly_level || null,
    last_updated: r.last_updated || null,
    ena_url: r.accession ? `https://www.ebi.ac.uk/ena/browser/view/${r.accession}` : null,
  }));
  return {
    summary: `Found ${assemblies.length} ENA genome assemblies for query (${query}).`,
    query,
    returned: assemblies.length,
    assemblies,
  };
}

export async function listStudyReadRuns(
  fetchText: FetchText,
  args: { study_accession: string; library_strategy?: string; limit?: number }
) {
  const studyAcc = normalizeStudyAccession(args.study_accession);
  const clauses = [`study_accession="${studyAcc}"`];
  if (args.library_strategy) {
    const strat = sanitizeValue(args.library_strategy);
    if (strat.length >= 2) clauses.push(`library_strategy="${strat}"`);
  }
  const limit = clampLimit(args.limit, 10, 30);
  const query = clauses.join(' AND ');
  const rows = await queryEna(
    fetchText,
    'read_run',
    query,
    [
      'run_accession',
      'experiment_accession',
      'sample_accession',
      'instrument_platform',
      'instrument_model',
      'library_strategy',
      'library_layout',
      'read_count',
      'base_count',
      'fastq_ftp',
    ],
    limit
  );
  const runs = rows.map((r) => ({
    run_accession: r.run_accession ?? '',
    experiment_accession: r.experiment_accession || null,
    sample_accession: r.sample_accession || null,
    instrument_platform: r.instrument_platform || null,
    instrument_model: r.instrument_model || null,
    library_strategy: r.library_strategy || null,
    library_layout: r.library_layout || null,
    read_count: r.read_count ? Number(r.read_count) : null,
    base_count: r.base_count ? Number(r.base_count) : null,
    fastq_urls: r.fastq_ftp ? r.fastq_ftp.split(';').filter(Boolean).map((u) => `https://${u}`) : [],
  }));
  return {
    summary: `Retrieved ${runs.length} sequencing read runs for ENA study ${studyAcc}.`,
    study_accession: studyAcc,
    returned: runs.length,
    runs,
  };
}

export async function getEnaTaxonomy(
  fetchText: FetchText,
  args: { taxonomy_id?: string; scientific_name?: string; limit?: number }
) {
  const clauses: string[] = [];
  if (args.taxonomy_id) clauses.push(`tax_id=${normalizeTaxId(args.taxonomy_id)}`);
  if (args.scientific_name) {
    const sn = sanitizeValue(args.scientific_name);
    if (sn.length < 2) throw new InputError('scientific_name must be at least 2 characters.');
    clauses.push(`scientific_name="${sn}"`);
  }
  if (clauses.length === 0) {
    throw new InputError('Provide either taxonomy_id or scientific_name.');
  }
  const limit = clampLimit(args.limit, 5, 20);
  const query = clauses.join(' AND ');
  const rows = await queryEna(
    fetchText,
    'taxon',
    query,
    ['tax_id', 'scientific_name', 'common_name', 'rank', 'lineage', 'genetic_code'],
    limit
  );
  const taxa = rows.map((r) => ({
    tax_id: r.tax_id ?? '',
    scientific_name: r.scientific_name ?? '',
    common_name: r.common_name || null,
    rank: r.rank || null,
    lineage: r.lineage ? r.lineage.split(';').map((s) => s.trim()).filter(Boolean) : [],
    genetic_code: r.genetic_code || null,
  }));
  const first = taxa[0];
  return {
    summary: first
      ? `ENA taxon ${first.tax_id} (${first.scientific_name}, rank: ${first.rank ?? 'unknown'}), ${taxa.length} match(es).`
      : `No ENA taxonomy records found for query (${query}).`,
    query,
    returned: taxa.length,
    taxa,
  };
}
