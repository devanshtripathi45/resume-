import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        const { queries, location, jobType } = await request.json();

        const apiKey = process.env.JSEARCH_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ error: 'JSearch API key not configured' }, { status: 500 });
        }

        if (!queries || queries.length === 0) {
            return NextResponse.json({ error: 'Search queries required' }, { status: 400 });
        }

        const allJobs: JobResult[] = [];
        const seenIds = new Set<string>();

        // Search for top 2-3 queries to get diverse results
        const topQueries = queries.slice(0, 3);

        for (const query of topQueries) {
            try {
                const searchQuery = location ? `${query} in ${location}` : query;
                const params = new URLSearchParams({
                    query: searchQuery,
                    page: '1',
                    num_pages: '1',
                    date_posted: 'month',
                });

                if (jobType && jobType !== 'all') {
                    params.append('employment_types', jobType.toUpperCase());
                }

                const response = await fetch(
                    `https://jsearch.p.rapidapi.com/search?${params.toString()}`,
                    {
                        method: 'GET',
                        headers: {
                            'x-rapidapi-host': 'jsearch.p.rapidapi.com',
                            'x-rapidapi-key': apiKey,
                        },
                    }
                );

                if (!response.ok) {
                    console.error(`JSearch error for query "${query}":`, response.status);
                    continue;
                }

                const data = await response.json();
                const jobs = data.data || [];

                for (const job of jobs) {
                    const id = job.job_id || `${job.employer_name}-${job.job_title}`;
                    if (!seenIds.has(id)) {
                        seenIds.add(id);
                        allJobs.push({
                            id,
                            title: job.job_title || 'Unknown Title',
                            company: job.employer_name || 'Unknown Company',
                            location: job.job_city
                                ? `${job.job_city}, ${job.job_country || ''}`
                                : job.job_country || 'Remote',
                            is_remote: job.job_is_remote || false,
                            employment_type: job.job_employment_type || 'FULLTIME',
                            posted_at: job.job_posted_at_datetime_utc || null,
                            apply_link: job.job_apply_link || '#',
                            description: job.job_description?.slice(0, 300) || '',
                            salary_min: job.job_min_salary || null,
                            salary_max: job.job_max_salary || null,
                            salary_currency: job.job_salary_currency || 'USD',
                            salary_period: job.job_salary_period || null,
                            logo: job.employer_logo || null,
                            required_skills: job.job_required_skills || [],
                        });
                    }
                }
            } catch (err) {
                console.error(`Error fetching for query "${query}":`, err);
            }
        }

        return NextResponse.json({
            jobs: allJobs,
            total: allJobs.length,
            success: true,
        });
    } catch (error) {
        console.error('Job search error:', error);
        return NextResponse.json({ error: 'Failed to search jobs. Please try again.' }, { status: 500 });
    }
}

interface JobResult {
    id: string;
    title: string;
    company: string;
    location: string;
    is_remote: boolean;
    employment_type: string;
    posted_at: string | null;
    apply_link: string;
    description: string;
    salary_min: number | null;
    salary_max: number | null;
    salary_currency: string;
    salary_period: string | null;
    logo: string | null;
    required_skills: string[];
}
