FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.9.18 /uv /uvx /bin/

WORKDIR /app
ENV UV_COMPILE_BYTECODE=1
ENV UV_LINK_MODE=copy
ENV PORT=8080

COPY pyproject.toml uv.lock* ./
RUN uv sync --no-dev

COPY config.py models.py scout_agent.py architect_agent.py pipeline.py ./

EXPOSE 8080
CMD ["uv", "run", "uvicorn", "pipeline:app", "--host", "0.0.0.0", "--port", "8080"]
