"""
Main entry point for the Travel Quote application.
This file imports the FastAPI app directly from app.main.

This is a simple re-export of the FastAPI app to make it available
at the root level for Gunicorn's worker class to load.
"""
from app.main import app

# The app variable is now available for Gunicorn to import

# For direct execution via Python using Uvicorn
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=5000, reload=True)