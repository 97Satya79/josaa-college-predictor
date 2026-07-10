from catboost import CatBoostClassifier

print("🤖 Waking up the AI...")

# 1. Load the trained model into memory
model = CatBoostClassifier()
model.load_model("josaa_predictor_model.cbm")

print("✅ Model loaded successfully!\n")

# 2. Set up our test scenarios
# Remember, the model strictly expects these 6 features in this exact order:
# ['institute', 'branch', 'quota', 'Category', 'gender', 'Candidate_Rank']

print("🔍 Running Test Scenario 1 (The Safe Student)...")
safe_student = [
    "National Institute of Technology, Rourkela", # Institute
    "Computer Science and Engineering",           # Branch
    "OS",                                         # Quota
    "OPEN",                                       # Category
    "Neutral",                                    # Gender
    1500                                          # Rank
]

print("🔍 Running Test Scenario 2 (The Reach Student)...")
reach_student = [
    "National Institute of Technology, Rourkela", 
    "Computer Science and Engineering",           
    "OS",                                         
    "OPEN",                                       
    "Neutral",                                    
    45000                                         
]

# 3. Create a function to score the students
def test_admission_chances(student_data):
    # predict_proba returns two numbers: [Chance of Rejection, Chance of Admission]
    # We grab the second number (index 1) to get the Admission chance
    probability = model.predict_proba(student_data)[1]
    
    # Convert it to a clean percentage
    percentage = round(probability * 100, 2)
    return percentage

# 4. Print the final results
print("-" * 40)
print(f"Safe Student Chance: {test_admission_chances(safe_student)}%")
print(f"Reach Student Chance: {test_admission_chances(reach_student)}%")
print("-" * 40)