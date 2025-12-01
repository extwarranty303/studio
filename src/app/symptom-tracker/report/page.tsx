
'use client';

import { useState, useTransition, useMemo, useRef } from 'react';
import { httpsCallable } from 'firebase/functions';
import { format, subDays } from 'date-fns';
import { Loader2, Printer, BrainCircuit, AlertTriangle, Upload, File, X, Image as ImageIcon, Calendar as CalendarIcon } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useRouter } from 'next/navigation';
import { DateRange } from 'react-day-picker';

import { useFirebase, useUser } from '@/firebase';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/app/logo';
import { analyzeSymptomsWithImaging } from '@/ai/flows/ai-analyze-symptoms-with-imaging';
import { analyzeSymptomsWithReport } from '@/ai/flows/ai-analyze-symptoms-with-report';
import { consolidateAnalyses } from '@/ai/flows/ai-consolidate-analyses';
import { generateDoctorQuestions } from '@/ai/flows/ai-generate-doctor-questions';

/**
 * @fileoverview This page generates a professional, printable report of a user's logged symptoms.
 *
 * It uses a Firebase Cloud Function to perform efficient, server-side aggregation of symptom data
 * for a specified date range. This makes loading the initial page instantaneous and report
 * generation much faster. It includes AI-powered analysis and supports uploading medical documents
 * for a more comprehensive summary.
 */

// Define types for data structures used in the report.
interface Symptom {
  id: string;
  date: string;
  severity: number;
  frequency: number;
  symptom: string;
}

interface ReportStats {
  totalEntries: number;
  averageSeverity: number;
  averageFrequency: number;
  mostCommonSymptom: string;
}

interface ReportData {
  symptoms: Symptom[];
  stats: ReportStats;
}

interface FilePreview {
  name: string;
  type: 'image' | 'document';
  url: string; // data URI
}

const CHART_COLORS = {
  severity: 'hsl(var(--primary))',
  frequency: 'hsl(var(--accent))',
};

// Main component for the Symptom Report page.
export default function SymptomReportPage() {
  const { app } = useFirebase(); // Get the Firebase app instance to call functions
  const { user, userProfile, isUserLoading } = useUser();
  const router = useRouter();
  const { toast } = useToast();

  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: subDays(new Date(), 29),
    to: new Date(),
  });
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  
  // AI-related state
  const [isAnalysisPending, startAnalysisTransition] = useTransition();
  const [analysis, setAnalysis] = useState('');
  const [doctorQuestions, setDoctorQuestions] = useState<string[]>([]);
  const [analysisError, setAnalysisError] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<FilePreview[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * Generates the report by calling the `generateSymptomReport` Cloud Function.
   */
  const handleGenerateReport = async () => {
    if (!user || !dateRange?.from || !dateRange?.to) {
      toast({ variant: 'destructive', title: 'Please select a valid date range.' });
      return;
    }
    setIsGenerating(true);
    setReportError(null);
    setReportData(null); // Clear previous report
    setAnalysis(''); // Clear previous analysis
    setDoctorQuestions([]);

    try {
      const generateSymptomReport = httpsCallable(app, 'generateSymptomReport');
      const result: any = await generateSymptomReport({
        userId: user.uid,
        startDate: format(dateRange.from, 'yyyy-MM-dd'),
        endDate: format(dateRange.to, 'yyyy-MM-dd'),
      });

      if (result.data.success) {
        setReportData(result.data as ReportData);
      } else {
        throw new Error('The report could not be generated.');
      }
    } catch (error: any) {
      console.error('Error generating report:', error);
      setReportError(error.message || 'An unexpected error occurred.');
    } finally {
      setIsGenerating(false);
    }
  };

  /**
   * Generates the AI analysis based on the current report data and uploaded files.
   */
  const handleGenerateAnalysis = () => {
    if (!reportData) {
        toast({variant: 'destructive', title: 'No Report Data', description: "Please generate a symptom report first."});
        return;
    }
        
    startAnalysisTransition(async () => {
        setAnalysisError('');
        setAnalysis('');
        setDoctorQuestions([]);
        
        try {
            const symptomInput = {
                symptoms: reportData.symptoms.map(s => ({
                    symptom: s.symptom,
                    severity: s.severity,
                    frequency: s.frequency,
                    date: format(new Date(s.date), 'yyyy-MM-dd')
                }))
            };

            let individualAnalyses: string[] = [];

            if (symptomInput.symptoms.length > 0) {
                 const symptomAnalysisResult = await httpsCallable(app, 'analyzeSymptomPatterns')({ userId: user!.uid });
                 individualAnalyses.push((symptomAnalysisResult.data as any).insights);
            }

            if (previews.length > 0) {
                 const fileAnalysisPromises = previews.map(preview => {
                    if (preview.type === 'image') {
                        return analyzeSymptomsWithImaging({ ...symptomInput, imagingDataUri: preview.url });
                    } else {
                        return analyzeSymptomsWithReport({ ...symptomInput, reportDataUri: preview.url });
                    }
                });
                const fileAnalysisResults = await Promise.all(fileAnalysisPromises);
                individualAnalyses.push(...fileAnalysisResults.map(res => res.analysis));
            }

            if (individualAnalyses.length === 0) {
                setAnalysisError("Please log symptoms or upload a document to generate an analysis.");
                return;
            }

            const consolidationResult = await consolidateAnalyses({ 
                analyses: individualAnalyses,
                userName: userProfile?.username || 'the patient'
            });
            const finalReport = consolidationResult.consolidatedReport;
            setAnalysis(finalReport);

            if (finalReport) {
                const questionsResult = await generateDoctorQuestions({ analysis: finalReport });
                setDoctorQuestions(questionsResult.questions);
            }

        } catch (e: any) {
            console.error("AI analysis failed:", e);
            setAnalysisError(e.message || "An error occurred while generating the analysis.");
        }
    });
  };

  // Helper functions for file handling
  const toDataURL = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
        const newFiles = Array.from(event.target.files);
        let currentPreviews = [...previews];

        for (const file of newFiles) {
            const allowedImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
            const allowedDocTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
            const isImage = allowedImageTypes.includes(file.type);
            const isDocument = allowedDocTypes.includes(file.type);

            if (isImage || isDocument) {
                const dataUrl = await toDataURL(file);
                currentPreviews.push({ name: file.name, type: isImage ? 'image' : 'document', url: dataUrl });
            } else {
                toast({ variant: 'destructive', title: 'Invalid File Type', description: `File '${file.name}' was ignored.` });
            }
        }
        setPreviews(currentPreviews);
    }
    if(fileInputRef.current) fileInputRef.current.value = '';
  };
    
  const removeFile = (indexToRemove: number) => {
    setPreviews(prev => prev.filter((_, index) => index !== indexToRemove));
  }

  // Derived data for charts
  const chartData = useMemo(() => {
    return reportData?.symptoms.map(s => ({
      date: format(new Date(s.date), 'MMM d'),
      severity: s.severity,
      frequency: s.frequency,
    })).reverse() ?? [];
  }, [reportData]);

  if (isUserLoading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  const displayName = userProfile?.username || 'User';

  return (
    <>
      <div id="app-container" className="bg-background text-foreground min-h-screen flex flex-col">
        <header className="p-4 sm:p-6 flex flex-col sm:flex-row justify-between items-center print:hidden border-b sticky top-0 bg-background/80 backdrop-blur-sm z-10 gap-4">
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Symptom History Report
            </h1>
            <div className="flex flex-wrap items-center justify-center gap-2">
                <Popover>
                    <PopoverTrigger asChild>
                    <Button
                        id="date"
                        variant={"outline"}
                        className={cn(
                        "w-[300px] justify-start text-left font-normal",
                        !dateRange && "text-muted-foreground"
                        )}
                    >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {dateRange?.from ? (
                        dateRange.to ? (
                            <>
                            {format(dateRange.from, "LLL dd, y")} -{" "}
                            {format(dateRange.to, "LLL dd, y")}
                            </>
                        ) : (
                            format(dateRange.from, "LLL dd, y")
                        )
                        ) : (
                        <span>Pick a date</span>
                        )}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                    <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={dateRange?.from}
                        selected={dateRange}
                        onSelect={setDateRange}
                        numberOfMonths={2}
                    />
                    </PopoverContent>
                </Popover>
                <Button onClick={handleGenerateReport} disabled={isGenerating}>
                    {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Generate Report
                </Button>
                <Button onClick={() => window.print()} disabled={!reportData}>
                    <Printer className="mr-2 h-4 w-4" />
                    Print / Save
                </Button>
            </div>
        </header>

        <main className="p-4 sm:p-8 flex-1">
          <div id="printable-area" className="max-w-4xl mx-auto bg-card p-6 sm:p-10 rounded-lg shadow-md border print:!shadow-none print:!border-none print:p-0 print:bg-transparent">
            
            <div className="mb-12 flex flex-col items-center">
                <Logo width={(354.6 * 2) * 1.5} height={(71.1 * 2) * 1.5} />
                <div className="text-center mt-8">
                    <h2 className="text-4xl font-bold text-foreground">Symptom History Report</h2>
                    <p className="text-muted-foreground text-2xl">
                        Analysis for: {displayName}
                    </p>
                </div>
            </div>

            {isGenerating && (
                <div className="flex items-center justify-center h-64">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            )}

            {reportError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Error Generating Report</AlertTitle>
                    <AlertDescription>{reportError}</AlertDescription>
                </Alert>
            )}

            {!reportData && !isGenerating && !reportError && (
                 <div className="text-center py-20 border-2 border-dashed rounded-lg">
                    <h3 className="text-lg font-medium">Generate Your Report</h3>
                    <p className="text-muted-foreground mt-2">
                        Select a date range and click "Generate Report" to begin.
                    </p>
                </div>
            )}

            {reportData && (
                <>
                {(reportData.symptoms.length > 0) ? (
                    <div className="space-y-12">
                        {/* AI Analysis Section */}
                        <div className="page-break-inside-avoid">
                             <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden mb-4">
                                <div className="flex-grow">
                                    <h3 className="text-xl font-semibold border-b pb-2">AI-Powered Summary</h3>
                                    <p className="text-sm text-muted-foreground mt-1">
                                        Optionally add medical images or reports for a more detailed analysis.
                                    </p>
                                </div>
                                <Button onClick={handleGenerateAnalysis} disabled={isAnalysisPending}>
                                    <BrainCircuit className="mr-2 h-4 w-4" />
                                    {isAnalysisPending ? 'Analyzing...' : 'Generate AI Summary'}
                                </Button>
                            </div>
                            <div className="print:hidden">
                                <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,.doc,.docx,.txt" className="hidden" multiple={true} />
                                <Button variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={isAnalysisPending}>
                                    <Upload className="mr-2 h-4 w-4" /> Add Image or Document
                                </Button>
                                {previews.length > 0 && (
                                    <div className="mt-4 space-y-2">
                                        {previews.map((preview, index) => (
                                            <div key={index} className="flex items-center gap-3 p-2 rounded-md border bg-muted/50">
                                                {preview.type === 'image' ? <ImageIcon className="h-5 w-5 flex-shrink-0 text-muted-foreground" /> : <File className="h-5 w-5 flex-shrink-0 text-muted-foreground" />}
                                                <p className="text-sm font-medium truncate flex-grow">{preview.name}</p>
                                                <Button variant="ghost" size="icon" onClick={() => removeFile(index)}><X className="h-4 w-4" /></Button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {/* AI Results */}
                            <div className="mt-4">
                                {isAnalysisPending && <div className="space-y-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /></div>}
                                {analysisError && <Alert variant="destructive" className="print:hidden"><AlertTriangle className="h-4 w-4" /><AlertTitle>Analysis Error</AlertTitle><AlertDescription>{analysisError}</AlertDescription></Alert>}
                                {analysis && <ReactMarkdown className="prose prose-sm dark:prose-invert max-w-none">{analysis}</ReactMarkdown>}
                                {doctorQuestions.length > 0 && (
                                    <div className="mt-6 page-break-inside-avoid">
                                        <h4 className="font-semibold mb-2">Suggested Questions for Your Doctor:</h4>
                                        <ul className="list-disc pl-5 space-y-1 text-sm">
                                            {doctorQuestions.map((q, i) => <li key={i}>{q}</li>)}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Report Stats & Chart */}
                        <div className="space-y-12">
                            <Card className="page-break-before page-break-inside-avoid print:shadow-none print:border-none print:bg-transparent">
                                <CardHeader>
                                    <CardTitle>Report Summary</CardTitle>
                                    <CardDescription>Key statistics for the selected period.</CardDescription>
                                </CardHeader>
                                <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                                    <div className="p-4 bg-muted/50 rounded-lg">
                                        <p className="text-sm text-muted-foreground">Total Entries</p>
                                        <p className="text-2xl font-bold">{reportData.stats.totalEntries}</p>
                                    </div>
                                    <div className="p-4 bg-muted/50 rounded-lg">
                                        <p className="text-sm text-muted-foreground">Avg. Severity</p>
                                        <p className="text-2xl font-bold">{reportData.stats.averageSeverity.toFixed(1)}</p>
                                    </div>
                                     <div className="p-4 bg-muted/50 rounded-lg">
                                        <p className="text-sm text-muted-foreground">Avg. Frequency</p>
                                        <p className="text-2xl font-bold">{reportData.stats.averageFrequency.toFixed(1)}</p>
                                    </div>
                                     <div className="p-4 bg-muted/50 rounded-lg">
                                        <p className="text-sm text-muted-foreground">Top Symptom</p>
                                        <p className="text-2xl font-bold truncate">{reportData.stats.mostCommonSymptom}</p>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="page-break-inside-avoid print:shadow-none print:border-none print:bg-transparent">
                                <CardHeader>
                                    <CardTitle>Symptom Progression</CardTitle>
                                    <CardDescription>Severity and frequency of symptoms over time.</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <ResponsiveContainer width="100%" height={400}>
                                        <BarChart data={chartData}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                            <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" />
                                            <YAxis stroke="hsl(var(--muted-foreground))" domain={[0, 10]} />
                                            <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)' }} />
                                            <Legend />
                                            <Bar dataKey="severity" fill={CHART_COLORS.severity} name="Severity (1-10)" />
                                            <Bar dataKey="frequency" fill={CHART_COLORS.frequency} name="Frequency (1-10)" />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                ) : (
                    <div className="text-center py-20 border-2 border-dashed rounded-lg">
                        <h3 className="text-lg font-medium">No Data in Selected Range</h3>
                        <p className="text-muted-foreground mt-2">
                            There are no logged symptoms for this period. Try a different date range.
                        </p>
                    </div>
                )}
                </>
            )}

            <div className="mt-12 pt-6 border-t text-xs text-muted-foreground text-center">
                <p>Generated on {format(new Date(), 'MMMM d, yyyy')}</p>
                <p className="mt-2">© 2024 Chiari Connects. All rights reserved.</p>
            </div>
            </div>
        </main>
      </div>

      <style jsx global>{`
        @media print {
            body {
                background-color: #fff !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
            }
            #app-container > header {
                display: none;
            }
            main, #printable-area {
                padding: 0 !important;
                margin: 0 !important;
            }
            .page-break-before {
                break-before: page;
            }
            .page-break-inside-avoid {
                break-inside: avoid;
            }
        }
      `}</style>
    </>
  );
}
