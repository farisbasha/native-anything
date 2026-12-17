from fastapi import FastAPI
from fastapi.security import OAuth2PasswordBearer
api = FastAPI()

@api.get('/items')
async def items():
    return []
