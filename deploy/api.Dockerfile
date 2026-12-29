# The API, with the small models for Ask inside. Build it from the main folder.
FROM python:3.12-slim AS build
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /bin/uv
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --locked --no-dev
# Only what the download needs, so a change in the app doesn't download the models again.
COPY backend/app/__init__.py backend/app/download_models.py app/
COPY backend/app/services/__init__.py backend/app/services/errors.py \
     backend/app/services/embeddings.py backend/app/services/reranker.py app/services/
RUN .venv/bin/python -m app.download_models

FROM python:3.12-slim
RUN useradd --system --uid 1000 app
WORKDIR /app
ENV PATH=/app/.venv/bin:$PATH PYTHONUNBUFFERED=1
COPY --from=build /app/.venv .venv
COPY --from=build /app/.models .models
COPY backend/alembic.ini ./
COPY backend/migrations migrations
COPY backend/app app
USER app
EXPOSE 8000
# It also fails when the database can't be reached.
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --start-interval=1s --retries=3 \
  CMD ["python", "-c", "import urllib.request as r; r.urlopen('http://localhost:8000/api/health', timeout=4)"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
