# Material UI MCP Integration

This project uses the Material UI MCP server to provide AI assistants with direct access to MUI's official documentation and code examples.

## How to Use

When working with Material UI components, the AI assistant will automatically:
1. Fetch relevant MUI documentation using the `useMuiDocs` tool
2. Reference official MUI examples and best practices
3. Provide accurate, up-to-date component usage

## Benefits

- **Accurate Documentation**: AI responses are grounded in official MUI docs
- **Real Examples**: Code examples come from trusted sources
- **Up-to-date**: Always references the latest MUI version
- **No Hallucinations**: Avoids made-up or outdated information

## MCP Server Configuration

The MUI MCP server is configured in `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "mui-mcp": {
      "command": "npx",
      "args": ["-y", "@mui/mcp@latest"]
    }
  }
}
```

## Usage Guidelines

When asking about Material UI:
- Be specific about which component or feature you need
- Mention if you need examples, props, or styling guidance
- The AI will automatically fetch the relevant documentation

## Troubleshooting

If the MCP server isn't working:
1. Restart Cursor to reload MCP configuration
2. Check that `npx` is available in your PATH
3. Verify the MCP server is listed in Cursor's MCP settings


