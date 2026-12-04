# ebi-ena-nucleotide-genomics-mcp

Zero-key EMBL-EBI European Nucleotide Archive (ENA) server over Model Context Protocol (MCP). Genomics engineers, computational biologists, and biopharma sequencing teams can query public ENA studies, biological samples, genome assemblies, FASTQ read runs, and NCBI taxonomy records without an API key or account. It runs over Streamable HTTP right away.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free Cloudflare Worker endpoint.

```text
https://ebi-ena-nucleotide-genomics-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `search_ena_studies` | Search ENA sequencing studies by NCBI taxonomy ID, study accession, or title keyword |
| `search_ena_samples` | Search ENA biological samples by study accession, taxonomy ID, or scientific name |
| `search_ena_assemblies` | Search ENA genome assemblies by taxonomy ID, GCA accession, or assembly name |
| `list_study_read_runs` | List sequencing read runs, instrument models, library strategies, and FASTQ URLs for a study |
| `get_ena_taxonomy` | Look up ENA and NCBI taxonomy lineage, rank, scientific name, and genetic code |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "ebi-ena-nucleotide-genomics": {
      "url": "https://ebi-ena-nucleotide-genomics-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run the server locally on Node 20 or newer over stdio.

```bash
npm install
npm run build
npm start
```

## Compliance and reliability

Every upstream request queries `https://www.ebi.ac.uk/ena/portal/api/` with `Accept: application/json`, a clear `User-Agent` header (`mcpstamp-ebi-ena/1.0`), and automatic retry on transient network or 5xx faults. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream errors don't stay cached. All five tools declare read-only, non-destructive, idempotent, open-world annotations.

## More MCP servers and readiness check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.ebi-ena-nucleotide-genomics-mcp) with hosted commercial servers and priority endpoints.
