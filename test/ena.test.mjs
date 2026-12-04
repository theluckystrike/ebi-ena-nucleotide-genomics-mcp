import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getEnaTaxonomy,
  InputError,
  listStudyReadRuns,
  normalizeStudyAccession,
  normalizeTaxId,
  searchEnaAssemblies,
  searchEnaSamples,
  searchEnaStudies,
} from '../dist/core.js';
import { createServer, TOOL_INFO } from '../dist/tools.js';

const mockFetch = async (url) => {
  const u = new URL(url);
  const result = u.searchParams.get('result');
  if (result === 'study') {
    return JSON.stringify([
      {
        study_accession: 'PRJEB2445',
        secondary_study_accession: 'ERP000546',
        study_title: 'Illumina Body Map 2.0',
        center_name: 'ENA',
        first_public: '2011-02-23',
        tax_id: '9606',
        scientific_name: 'Homo sapiens',
      },
    ]);
  }
  if (result === 'sample') {
    return JSON.stringify([
      {
        sample_accession: 'SAMD00005359',
        secondary_sample_accession: 'DRS000001',
        scientific_name: 'Homo sapiens',
        tax_id: '9606',
        description: 'Human liver sample',
        collection_date: '2020-01-01',
        country: 'United Kingdom',
      },
    ]);
  }
  if (result === 'assembly') {
    return JSON.stringify([
      {
        accession: 'GCA_000001405',
        version: '29',
        assembly_name: 'GRCh38.p14',
        scientific_name: 'Homo sapiens',
        tax_id: '9606',
        assembly_level: 'chromosome',
        last_updated: '2023-04-23',
      },
    ]);
  }
  if (result === 'read_run') {
    return JSON.stringify([
      {
        run_accession: 'ERR030861',
        experiment_accession: 'ERX011199',
        sample_accession: 'ERS025098',
        instrument_platform: 'ILLUMINA',
        instrument_model: 'Illumina HiSeq 2000',
        library_strategy: 'RNA-Seq',
        library_layout: 'PAIRED',
        read_count: '74756517',
        base_count: '7475651700',
        fastq_ftp: 'ftp.sra.ebi.ac.uk/vol1/fastq/ERR030/ERR030861/ERR030861_1.fastq.gz',
      },
    ]);
  }
  if (result === 'taxon') {
    return JSON.stringify([
      {
        tax_id: '9606',
        scientific_name: 'Homo sapiens',
        common_name: 'human',
        rank: 'species',
        lineage: 'Eukaryota; Metazoa; Chordata; Mammalia; Primates; Hominidae; Homo; ',
        genetic_code: '1',
      },
    ]);
  }
  throw new Error(`Unexpected mock URL: ${url}`);
};

test('validators accept valid IDs and reject invalid ones', () => {
  assert.equal(normalizeTaxId('9606'), '9606');
  assert.throws(() => normalizeTaxId('abc'), InputError);
  assert.equal(normalizeStudyAccession('prjeb2445'), 'PRJEB2445');
  assert.throws(() => normalizeStudyAccession('INVALID'), InputError);
});

test('searchEnaStudies returns parsed studies', async () => {
  const res = await searchEnaStudies(mockFetch, { taxonomy_id: '9606', limit: 2 });
  assert.equal(res.returned, 1);
  assert.equal(res.studies[0].study_accession, 'PRJEB2445');
});

test('searchEnaSamples returns parsed samples', async () => {
  const res = await searchEnaSamples(mockFetch, { taxonomy_id: '9606', limit: 2 });
  assert.equal(res.returned, 1);
  assert.equal(res.samples[0].sample_accession, 'SAMD00005359');
});

test('searchEnaAssemblies returns parsed assemblies', async () => {
  const res = await searchEnaAssemblies(mockFetch, { accession: 'GCA_000001405', limit: 2 });
  assert.equal(res.returned, 1);
  assert.equal(res.assemblies[0].assembly_name, 'GRCh38.p14');
});

test('listStudyReadRuns parses counts and FASTQ URLs', async () => {
  const res = await listStudyReadRuns(mockFetch, { study_accession: 'PRJEB2445', limit: 2 });
  assert.equal(res.returned, 1);
  assert.equal(res.runs[0].read_count, 74756517);
  assert.equal(res.runs[0].fastq_urls.length, 1);
});

test('getEnaTaxonomy splits lineage array', async () => {
  const res = await getEnaTaxonomy(mockFetch, { taxonomy_id: '9606' });
  assert.equal(res.taxa[0].scientific_name, 'Homo sapiens');
  assert.ok(res.taxa[0].lineage.includes('Primates'));
});

test('createServer exposes all 5 tools', () => {
  const server = createServer(mockFetch);
  assert.ok(server);
  assert.equal(TOOL_INFO.length, 5);
});
