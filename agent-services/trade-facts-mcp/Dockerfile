FROM python:3.12-slim
WORKDIR /app
COPY pyproject.toml ./
COPY trade_facts ./trade_facts
RUN pip install --no-cache-dir ".[apify]"
ENV MCP_TRANSPORT=http PORT=8000
EXPOSE 8000
CMD ["trade-facts-mcp"]
