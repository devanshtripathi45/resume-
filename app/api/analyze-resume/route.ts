import { NextRequest, NextResponse } from 'next/server';
import Groq from 'groq-sdk';

export async function POST(request: NextRequest) {
    try {
        const { resumeText } = await request.json();

        if (!resumeText) {
            return NextResponse.json({ error: 'Resume text is required' }, { status: 400 });
        }

        const apiKey = process.env.GROQ_API_KEY;
        if (!apiKey || apiKey === 'your_groq_api_key_here') {
            // Return mock data if no API key configured
            return NextResponse.json({
                skills: ['Communication', 'Problem Solving', 'Teamwork'],
                experience_level: 'Entry Level',
                years_of_experience: '0-1',
                job_titles: ['Software Developer', 'Junior Developer', 'Trainee'],
                industries: ['Technology', 'IT Services'],
                languages: [],
                frameworks: [],
                education: 'Mentioned in resume',
                summary: 'Please add your Groq API key to enable AI-powered resume analysis.',
                missing_skills: [],
                search_queries: ['Software Developer jobs', 'Junior Developer jobs'],
                groq_not_configured: true,
            });
        }

        const groq = new Groq({ apiKey });

        const prompt = `You are an expert ATS (Applicant Tracking System) and career counselor. Analyze the following resume carefully and extract structured information.

RESUME TEXT:
---
${resumeText.slice(0, 4000)}
---

Respond ONLY with a valid JSON object (no markdown, no code blocks, just pure JSON) with these exact fields:
{
  "skills": ["skill1", "skill2", ...],
  "frameworks": ["framework1", ...],
  "languages": ["language1", ...],
  "experience_level": "Fresher/Junior/Mid-Level/Senior/Lead",
  "years_of_experience": "0/1-2/3-5/5+",
  "job_titles": ["Best matching job title 1", "Best matching job title 2", "Best matching job title 3"],
  "industries": ["Industry 1", "Industry 2"],
  "education": "Highest degree and field",
  "summary": "2-3 sentence professional summary of this candidate",
  "missing_skills": ["skill that would help this person", ...],
  "search_queries": ["query1 for job search", "query2 for job search", "query3 for job search"]
}

Be precise and base analysis ONLY on the resume content provided. Extract REAL skills, not assumptions.`;

        const completion = await groq.chat.completions.create({
            model: 'llama-3.3-70b-versatile',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3,
            max_tokens: 1024,
        });

        const content = completion.choices[0]?.message?.content || '';

        // Extract JSON from response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('Invalid AI response format');
        }

        const analysis = JSON.parse(jsonMatch[0]);
        return NextResponse.json({ ...analysis, success: true });
    } catch (error) {
        console.error('Analyze error:', error);
        return NextResponse.json({ error: 'Failed to analyze resume. Please check your Groq API key.' }, { status: 500 });
    }
}
