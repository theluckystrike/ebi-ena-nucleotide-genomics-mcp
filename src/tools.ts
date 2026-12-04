import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getEnaTaxonomy,
  InputError,
  listStudyReadRuns,
  REPO,
  searchEnaAssemblies,
  searchEnaSamples,
  searchEnaStudies,
} from './core.js';
import type { FetchText } from './types.js';

export const VERSION = '1.0.1';

export const META = {
  alias: 'ebi-ena-nucleotide-genomics',
  metaDescription:
    'Zero-key EMBL-EBI European Nucleotide Archive (ENA) MCP server for sequencing studies, biological samples, genome assemblies, read runs, and taxonomy.',
  intro:
    'Live EMBL-EBI European Nucleotide Archive (ENA) Portal API queries for sequencing studies, samples, genome assemblies, FASTQ read runs, and NCBI taxonomy.',
};

export const TOOL_INFO = [
  {
    name: 'search_ena_studies',
    blurb: 'Search ENA sequencing studies by NCBI taxonomy ID, study accession, or title keyword.',
  },
  {
    name: 'search_ena_samples',
    blurb: 'Search ENA biological samples by study accession, NCBI taxonomy ID, or scientific name.',
  },
  {
    name: 'search_ena_assemblies',
    blurb: 'Search ENA genome assemblies by taxonomy ID, GCA accession, or assembly name.',
  },
  {
    name: 'list_study_read_runs',
    blurb: 'List sequencing read runs, instrument models, library strategies, and FASTQ URLs for an ENA study.',
  },
  {
    name: 'get_ena_taxonomy',
    blurb: 'Look up ENA/NCBI taxonomy lineage, rank, scientific name, and genetic code by tax ID or species name.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok(data: Record<string, unknown> & { summary: string }) {
  return {
    content: [{ type: 'text' as const, text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: `${e instanceof InputError ? 'Error' : 'Upstream EBI ENA error'}: ${msg}` }],
  };
}

const wrap = <A>(fn: (a: A) => Promise<Record<string, unknown> & { summary: string }>) => async (a: A) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText: FetchText): McpServer {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'search_ena_studies',
    {
      title: 'Search ENA sequencing studies',
      description:
        'Search EMBL-EBI European Nucleotide Archive (ENA) sequencing studies by NCBI taxonomy ID (e.g. "9606"), study accession (e.g. "PRJEB2445"), or title keyword.',
      inputSchema: {
        taxonomy_id: z.string().optional().describe('NCBI taxonomy ID (e.g. "9606" for Homo sapiens).'),
        study_accession: z.string().optional().describe('ENA/BioProject study accession (e.g. "PRJEB2445").'),
        keyword: z.string().optional().describe('Keyword to match in the study title (e.g. "transcriptome").'),
        limit: z.number().int().min(1).max(30).optional().describe('Maximum studies to return (default 10, max 30).'),
      },
      annotations: { title: 'Search ENA sequencing studies', ...RO },
    },
    wrap((a: any) => searchEnaStudies(fetchText, a))
  );

  server.registerTool(
    'search_ena_samples',
    {
      title: 'Search ENA biological samples',
      description:
        'Search EMBL-EBI ENA biological samples by study accession, NCBI taxonomy ID, or scientific name, returning collection dates and geographic metadata.',
      inputSchema: {
        study_accession: z.string().optional().describe('ENA/BioProject study accession (e.g. "PRJEB2445").'),
        taxonomy_id: z.string().optional().describe('NCBI taxonomy ID (e.g. "9606").'),
        scientific_name: z.string().optional().describe('Exact scientific name (e.g. "Homo sapiens").'),
        limit: z.number().int().min(1).max(30).optional().describe('Maximum samples to return (default 10, max 30).'),
      },
      annotations: { title: 'Search ENA biological samples', ...RO },
    },
    wrap((a: any) => searchEnaSamples(fetchText, a))
  );

  server.registerTool(
    'search_ena_assemblies',
    {
      title: 'Search ENA genome assemblies',
      description:
        'Search EMBL-EBI ENA genome assemblies by NCBI taxonomy ID, GCA accession (e.g. "GCA_000001405"), or assembly name (e.g. "GRCh38").',
      inputSchema: {
        taxonomy_id: z.string().optional().describe('NCBI taxonomy ID (e.g. "9606").'),
        assembly_name: z.string().optional().describe('Assembly name substring (e.g. "GRCh38").'),
        accession: z.string().optional().describe('GenBank/ENA assembly accession (e.g. "GCA_000001405").'),
        limit: z.number().int().min(1).max(30).optional().describe('Maximum assemblies to return (default 10, max 30).'),
      },
      annotations: { title: 'Search ENA genome assemblies', ...RO },
    },
    wrap((a: any) => searchEnaAssemblies(fetchText, a))
  );

  server.registerTool(
    'list_study_read_runs',
    {
      title: 'List sequencing read runs for an ENA study',
      description:
        'List sequencing read runs (ERR/SRR/DRR) for an ENA study accession, including instrument model, library strategy, read/base counts, and FASTQ download URLs.',
      inputSchema: {
        study_accession: z.string().min(6).describe('ENA/BioProject study accession (e.g. "PRJEB2445").'),
        library_strategy: z.string().optional().describe('Optional library strategy filter (e.g. "RNA-Seq", "WGS", "WXS").'),
        limit: z.number().int().min(1).max(30).optional().describe('Maximum read runs to return (default 10, max 30).'),
      },
      annotations: { title: 'List sequencing read runs for an ENA study', ...RO },
    },
    wrap((a: any) => listStudyReadRuns(fetchText, a))
  );

  server.registerTool(
    'get_ena_taxonomy',
    {
      title: 'Get ENA taxonomy lineage',
      description:
        'Look up EMBL-EBI ENA taxonomy metadata, rank, common name, genetic code, and full taxonomic lineage by NCBI taxonomy ID or scientific name.',
      inputSchema: {
        taxonomy_id: z.string().optional().describe('NCBI taxonomy ID (e.g. "9606").'),
        scientific_name: z.string().optional().describe('Exact scientific name (e.g. "Homo sapiens").'),
        limit: z.number().int().min(1).max(20).optional().describe('Maximum records to return (default 5, max 20).'),
      },
      annotations: { title: 'Get ENA taxonomy lineage', ...RO },
    },
    wrap((a: any) => getEnaTaxonomy(fetchText, a))
  );

  return server;
}
