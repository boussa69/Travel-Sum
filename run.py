"""
Starter script for the Travel Quote application.
This script launches uvicorn directly, which is better for FastAPI.
"""
import uvicorn

if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=5000, reload=True)