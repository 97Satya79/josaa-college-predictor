from fastapi import FastAPI
from pydantic import BaseModel
from catboost import CatBoostClassifier

print("🚀 Booting up FastAPI ML Server...")

app = FastAPI()

# 1. Load the model exactly once into RAM when the server starts
model = CatBoostClassifier()
model.load_model("josaa_predictor_model.cbm")
print("✅ CatBoost Brain loaded and ready!")

# 2. Define the exact JSON structure we expect from Node.js
class CollegeOption(BaseModel):
    institute: str
    branch: str
    quota: str
    Category: str  # The Node.js 'seatType' needs to be sent as 'Category'
    gender: str

class ScoreRequest(BaseModel):
    student_rank: int
    colleges: list[CollegeOption]

# 3. Create the scoring endpoint
@app.post("/ml/score")
async def score_colleges(request: ScoreRequest):
    scored_results = []
    
    for college in request.colleges:
        # Arrange the data exactly how the model was trained
        features = [
            college.institute, 
            college.branch, 
            college.quota, 
            college.Category, 
            college.gender, 
            request.student_rank
        ]
        
        # Calculate the probability (Index 1 is the 'Admitted' chance)
        probability = model.predict_proba(features)[1]
        
        # Create a clean dictionary to send back
        scored_college = college.dict()
        scored_college['ai_confidence'] = round(probability * 100, 1)
        scored_results.append(scored_college)
        
    return {"success": True, "scored_results": scored_results}