import requests
import json

def test_mood():
    url = "http://localhost:8000/api/detect-mood"
    payload = {"lyrics": "I am so happy today"}
    try:
        response = requests.post(url, json=payload)
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    test_mood()
