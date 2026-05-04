# 🚀 Gemini API Integration Guide

## ✅ What Changed

Your NotebookLM Clone now uses **Google Gemini API** instead of local Ollama!

| Feature | Before (Ollama) | After (Gemini) |
|---------|-----------------|---|
| **Setup** | Need to install Ollama | Just add API key |
| **Speed** | 5-30 seconds per response | 2-5 seconds per response |
| **Cost** | Free (local) | Free tier available (50 requests/min) |
| **Quality** | Good (TinyLLaMA) | Excellent (Gemini Pro) |
| **Internet** | Optional | Required |

---

## 🔑 Step 1: Get Your Gemini API Key

### Option A: Free API Key (Recommended)
1. Go to: https://makersuite.google.com/app/apikey
2. Click **"Create API Key"**
3. Copy the key

### Option B: Google Cloud Console
1. Visit: https://console.cloud.google.com/
2. Create new project
3. Enable Generative AI API
4. Create API key in credentials

---

## 📝 Step 2: Add API Key to Project

### Method 1: Edit .env File (Recommended)
```bash
# Edit backend/.env
GEMINI_API_KEY=your_actual_api_key_here
```

### Method 2: Set Environment Variable
```bash
# Windows PowerShell
$env:GEMINI_API_KEY="your_api_key_here"

# macOS/Linux
export GEMINI_API_KEY="your_api_key_here"
```

---

## 📦 Step 3: Install Dependencies

```bash
cd backend

# Activate virtual environment
venv\Scripts\activate  # Windows
# source venv/bin/activate  # macOS/Linux

# Install new dependencies
pip install -r requirements.txt
```

**New packages added:**
- `google-generativeai==0.3.0` - Gemini API SDK

---

## 🚀 Step 4: Start Your Application

### Terminal 1: Frontend
```bash
cd frontend
npm start
```

### Terminal 2: Backend (with Gemini)
```bash
cd backend
venv\Scripts\activate  # Windows
uvicorn main:app --reload --port 8000
```

✅ **That's it! No Ollama needed!**

---

## 🧪 Step 5: Test It

1. Open: http://localhost:3001
2. Upload a PDF
3. Ask a question
4. Get instant Gemini responses! 🎉

---

## 📊 API Usage Limits

| Tier | Requests/min | Tokens/day | Cost |
|------|-------------|-----------|------|
| Free | 60 | Generous | Free ✅ |
| Pro | Higher | Unlimited | $20/month |

**Free tier is perfect for development and testing!**

---

## 🔧 Troubleshooting

### Issue: "GEMINI_API_KEY not found"
**Solution:** Make sure .env file is created in backend/ directory with your API key

### Issue: "Invalid API key"
**Solution:** Double-check your key from makersuite.google.com - don't include extra spaces

### Issue: "Quota exceeded"
**Solution:** You've hit rate limits. Wait a minute or upgrade to Pro tier

### Issue: "No module named 'google'"
**Solution:** Run `pip install -r requirements.txt` again

---

## 📁 Files Changed

```
backend/
  ✅ main.py              - Updated to use Gemini API
  ✅ requirements.txt     - Added google-generativeai
  ✅ .env                 - Created with your API key
  ✅ .env.example         - Updated template
```

---

## 💡 Key Features

✅ **Instant Responses** - Much faster than TinyLLaMA  
✅ **Better Quality** - Gemini Pro is advanced AI  
✅ **Easy Setup** - No system requirements  
✅ **Free Tier** - Perfect for development  
✅ **Scalable** - Upgrade to Pro anytime  

---

## 📚 Useful Links

- **Gemini API Docs**: https://ai.google.dev/
- **Make Suite**: https://makersuite.google.com/
- **Python SDK**: https://pypi.org/project/google-generativeai/
- **Rate Limits**: https://ai.google.dev/quotas

---

## ✨ Summary

Your project now uses **Google Gemini API** for instant, high-quality AI responses!

**Next:** Add your API key to `backend/.env` and restart the backend. Then enjoy fast, intelligent PDF chat! 🚀
