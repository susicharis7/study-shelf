"""Downloads the AI models that run inside the API. `make setup` runs it."""

from app.services import embeddings, reranker


def main() -> None:
    embeddings.load_model(download=True)
    reranker.load_model(download=True)
    print("The models for Ask are ready")


if __name__ == "__main__":
    main()
