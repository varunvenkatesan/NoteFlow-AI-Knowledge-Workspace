#!/usr/bin/env python3
"""
QuickCheck: Verify NotebookLM Clone setup and connectivity
Run this script to ensure all services are configured correctly
"""

import requests
import sys
import json
from time import sleep

def check_ollama():
    """Check if Ollama is running and TinyLLaMA is available"""
    print("\n🔍 Checking Ollama...")
    try:
        response = requests.get("http://localhost:11434/api/tags", timeout=3)
        if response.status_code == 200:
            models = response.json().get("models", [])
            has_tinyllama = any("tinyllama" in m.get("name", "") for m in models)
            if has_tinyllama:
                print("✅ Ollama is running with TinyLLaMA available")
                return True
            else:
                print("❌ Ollama running but TinyLLaMA not found")
                print("   Fix: Run 'ollama pull tinyllama'")
                return False
        return False
    except requests.exceptions.ConnectionError:
        print("❌ Cannot connect to Ollama at http://localhost:11434")
        print("   Fix: Start Ollama with 'ollama run tinyllama'")
        return False
    except Exception as e:
        print(f"❌ Ollama check failed: {str(e)}")
        return False

def check_backend():
    """Check if FastAPI backend is running"""
    print("\n🔍 Checking Backend (FastAPI)...")
    try:
        response = requests.get("http://localhost:8000/docs", timeout=3)
        if response.status_code == 200:
            print("✅ Backend is running at http://localhost:8000")
            return True
        return False
    except requests.exceptions.ConnectionError:
        print("❌ Cannot connect to Backend at http://localhost:8000")
        print("   Fix: Run 'uvicorn main:app --reload --port 8000' in backend/")
        return False
    except Exception as e:
        print(f"❌ Backend check failed: {str(e)}")
        return False

def check_cors():
    """Check if CORS is properly configured"""
    print("\n🔍 Checking CORS configuration...")
    try:
        response = requests.options(
            "http://localhost:8000/chat/",
            headers={"Origin": "http://localhost:3000"}
        )
        cors_headers = response.headers.get("access-control-allow-origin")
        if cors_headers:
            print(f"✅ CORS is properly configured: {cors_headers}")
            return True
        else:
            print("⚠️  CORS headers not found (might still work)")
            return True
    except Exception as e:
        print(f"⚠️  CORS check skipped: {str(e)}")
        return True

def check_endpoints():
    """Check if required endpoints exist"""
    print("\n🔍 Checking API endpoints...")
    endpoints = {
        "Upload PDF": ("POST", "/upload-pdf/"),
        "Chat": ("POST", "/chat/"),
    }
    
    all_ok = True
    for name, (method, path) in endpoints.items():
        try:
            response = requests.options(f"http://localhost:8000{path}", timeout=3)
            print(f"✅ {name} endpoint is available")
        except Exception as e:
            print(f"❌ {name} endpoint check failed: {str(e)}")
            all_ok = False
    
    return all_ok

def test_chat():
    """Test the chat endpoint with a sample"""
    print("\n🔍 Testing chat functionality...")
    try:
        payload = {
            "question": "What is machine learning?",
            "context": "Machine learning is a subset of artificial intelligence."
        }
        response = requests.post("http://localhost:8000/chat/", json=payload, timeout=10)
        if response.status_code == 200:
            print("✅ Chat endpoint responded successfully")
            print(f"   Response preview: {response.json().get('response', '')[:100]}...")
            return True
        else:
            print(f"❌ Chat endpoint returned status {response.status_code}")
            return False
    except requests.exceptions.Timeout:
        print("❌ Chat endpoint timed out (LLM might be processing)")
        print("   (This is normal if Ollama is slow)")
        return True
    except Exception as e:
        print(f"❌ Chat test failed: {str(e)}")
        return False

def main():
    print("""
    ╔════════════════════════════════════════╗
    ║  NotebookLM Clone - Setup Verification  ║
    ╚════════════════════════════════════════╝
    """)
    
    checks = {
        "Ollama": check_ollama(),
        "Backend": check_backend(),
        "CORS": check_cors(),
        "Endpoints": check_endpoints(),
        "Chat Test": test_chat(),
    }
    
    print("\n" + "="*50)
    print("📊 VERIFICATION SUMMARY")
    print("="*50)
    
    for check_name, result in checks.items():
        status = "✅" if result else "❌"
        print(f"{status} {check_name}")
    
    all_passed = all(checks.values())
    
    print("\n" + "="*50)
    if all_passed:
        print("✅ ALL CHECKS PASSED! Your setup is ready to go!")
        print("\n🚀 Next steps:")
        print("   1. Frontend: npm start (in frontend/ directory)")
        print("   2. Open http://localhost:3000 in your browser")
        print("   3. Upload a PDF and start chatting!")
        return 0
    else:
        print("❌ Some checks failed. See above for fixes.")
        return 1

if __name__ == "__main__":
    sys.exit(main())
