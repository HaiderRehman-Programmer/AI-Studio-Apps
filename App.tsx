
import React, { useState, useRef } from 'react';
import { ViewState, StudySession, Concept, NoteAnalysis } from './types';
import { analyzeStudyNotes, getDeepExplanation } from './services/geminiService';
import ConceptCard from './components/ConceptCard';

// Initialize pdf.js worker
if (typeof window !== 'undefined' && (window as any).pdfjsLib) {
  (window as any).pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>('upload');
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [currentSession, setCurrentSession] = useState<StudySession | null>(null);
  const [subject, setSubject] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [explanation, setExplanation] = useState<{ concept: Concept; text: string } | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; preview: string; type: string }[]>([]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFiles = async (files: FileList) => {
    setLoading(true);
    const newFiles: { name: string; preview: string; type: string }[] = [];

    for (const file of Array.from(files)) {
      if (file.type === 'application/pdf') {
        try {
          const arrayBuffer = await file.arrayBuffer();
          const pdf = await (window as any).pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          
          // For Gemini efficiency, we'll take the first 3 pages as images
          const maxPages = Math.min(pdf.numPages, 3);
          for (let i = 1; i <= maxPages; i++) {
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 1.5 });
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            
            await page.render({ canvasContext: context, viewport }).promise;
            newFiles.push({
              name: `${file.name} (Page ${i})`,
              preview: canvas.toDataURL('image/png'),
              type: 'image/png'
            });
          }
        } catch (err) {
          console.error("Error processing PDF:", err);
        }
      } else if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        const imageData = await new Promise<string>((resolve) => {
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.readAsDataURL(file);
        });
        newFiles.push({
          name: file.name,
          preview: imageData,
          type: file.type
        });
      }
    }

    setUploadedFiles(prev => [...prev, ...newFiles]);
    setLoading(false);
  };

  const handleAnalyze = async () => {
    if (!subject || (!notes && uploadedFiles.length === 0)) return;
    setLoading(true);
    try {
      const imageUrls = uploadedFiles.map(f => f.preview);
      const analysis = await analyzeStudyNotes(notes, subject, imageUrls);
      
      const newSession: StudySession = {
        id: Date.now().toString(),
        timestamp: Date.now(),
        subject,
        content: notes + (uploadedFiles.length > 0 ? `\n[Processed ${uploadedFiles.length} pages/slides]` : ''),
        analysis
      };
      
      setSessions(prev => [newSession, ...prev]);
      setCurrentSession(newSession);
      setView('concepts');
      setNotes('');
      setSubject('');
      setUploadedFiles([]);
    } catch (error) {
      console.error("Failed to analyze notes:", error);
      alert("Something went wrong analyzing your notes. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeepExplain = async (concept: Concept) => {
    if (!currentSession) return;
    setLoading(true);
    try {
      const text = await getDeepExplanation(concept, currentSession.subject);
      setExplanation({ concept, text });
    } catch (error) {
      console.error("Failed to get explanation:", error);
    } finally {
      setLoading(false);
    }
  };

  const removeFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row text-slate-900">
      {/* Sidebar */}
      <aside className="w-full md:w-72 bg-slate-900 text-white p-6 flex flex-col">
        <div className="flex items-center gap-3 mb-10">
          <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center font-bold text-xl">A</div>
          <h1 className="text-xl font-bold tracking-tight">AceMind</h1>
        </div>

        <nav className="flex-1 space-y-2">
          <button 
            onClick={() => setView('upload')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${view === 'upload' ? 'bg-indigo-600' : 'hover:bg-slate-800'}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Session
          </button>
          <button 
            onClick={() => setView('history')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${view === 'history' ? 'bg-indigo-600' : 'hover:bg-slate-800'}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Study History
          </button>
        </nav>

        <div className="mt-auto pt-6 border-t border-slate-800">
          <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-2">Recent Subjects</p>
          <div className="space-y-1">
            {Array.from(new Set(sessions.map(s => s.subject))).slice(0, 5).map(sub => (
              <div key={sub} className="text-sm text-slate-300 py-1 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                {sub}
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-slate-50 relative">
        {loading && (
          <div className="absolute inset-0 z-50 bg-white/60 backdrop-blur-sm flex items-center justify-center">
            <div className="text-center">
              <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-indigo-900 font-medium">AceMind is processing your materials...</p>
              <p className="text-slate-500 text-sm mt-1">Extracting core concepts from your PDFs and notes.</p>
            </div>
          </div>
        )}

        <div className="max-w-5xl mx-auto p-6 md:p-10">
          {view === 'upload' && (
            <div className="max-w-3xl mx-auto">
              <div className="mb-8">
                <h2 className="text-3xl font-bold text-slate-900 mb-2">What are we studying today?</h2>
                <p className="text-slate-500 text-lg">Upload your PDFs, slides, or paste your notes.</p>
              </div>

              <div className="bg-white rounded-2xl shadow-xl p-8 border border-slate-200">
                <div className="mb-6">
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Subject Name</label>
                  <input 
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. World History, Quantum Physics, Marketing 101"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  />
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Upload PDFs or Slides (Images)</label>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-all group"
                  >
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      className="hidden" 
                      multiple 
                      accept="application/pdf,image/*"
                      onChange={(e) => e.target.files && processFiles(e.target.files)}
                    />
                    <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                      </svg>
                    </div>
                    <p className="text-slate-600 font-medium">Click to upload files</p>
                    <p className="text-slate-400 text-sm">PDF, PNG, JPG (Max 3 pages per PDF analyzed)</p>
                  </div>
                </div>

                {uploadedFiles.length > 0 && (
                  <div className="mb-6">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">Attached Materials ({uploadedFiles.length})</label>
                    <div className="flex flex-wrap gap-4">
                      {uploadedFiles.map((file, idx) => (
                        <div key={idx} className="relative group w-24 h-24 rounded-lg overflow-hidden border border-slate-200">
                          <img src={file.preview} alt="preview" className="w-full h-full object-cover" />
                          <button 
                            onClick={() => removeFile(idx)}
                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mb-6">
                  <label className="block text-sm font-semibold text-slate-700 mb-2">Additional Text Notes (Optional)</label>
                  <textarea 
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any specific instructions or extra notes..."
                    className="w-full h-32 px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all resize-none"
                  />
                </div>

                <button 
                  onClick={handleAnalyze}
                  disabled={!subject || (!notes && uploadedFiles.length === 0) || loading}
                  className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold text-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2"
                >
                  Generate Study Concepts
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </button>
              </div>
            </div>
          )}

          {view === 'concepts' && currentSession && (
            <div>
              <div className="flex items-center gap-4 mb-8">
                <button 
                  onClick={() => setView('upload')}
                  className="p-2 bg-white rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
                  </svg>
                </button>
                <div>
                  <h2 className="text-3xl font-bold text-slate-900">{currentSession.subject}</h2>
                  <p className="text-slate-500">Exam preparation summary and extracted concepts</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <h3 className="text-lg font-bold mb-3 flex items-center gap-2 text-indigo-700">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                      Quick Summary
                    </h3>
                    <p className="text-slate-600 leading-relaxed">{currentSession.analysis?.summary}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {currentSession.analysis?.concepts.map(concept => (
                      <ConceptCard 
                        key={concept.id} 
                        concept={concept} 
                        onExplain={handleDeepExplain} 
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="bg-amber-50 p-6 rounded-2xl border border-amber-100 sticky top-10">
                    <h3 className="text-amber-800 font-bold mb-4 flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                      Exam Strategies
                    </h3>
                    <ul className="space-y-4">
                      {currentSession.analysis?.studyTips.map((tip, idx) => (
                        <li key={idx} className="flex gap-3 text-sm text-amber-900 leading-snug">
                          <span className="shrink-0 w-6 h-6 bg-white rounded-full flex items-center justify-center font-bold border border-amber-200 text-amber-600">{idx + 1}</span>
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {view === 'history' && (
            <div>
              <h2 className="text-3xl font-bold text-slate-900 mb-8">Study History</h2>
              {sessions.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-300">
                  <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-slate-600">No sessions yet</h3>
                  <p className="text-slate-400">Upload your first materials to begin.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {sessions.map(session => (
                    <button 
                      key={session.id}
                      onClick={() => {
                        setCurrentSession(session);
                        setView('concepts');
                      }}
                      className="text-left bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-400 transition-all group"
                    >
                      <div className="flex justify-between items-start mb-4">
                        <span className="text-xs text-slate-400 font-medium">{new Date(session.timestamp).toLocaleDateString()}</span>
                        <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-bold uppercase tracking-wider group-hover:bg-indigo-50 group-hover:text-indigo-600">
                          {session.analysis?.concepts.length} Concepts
                        </span>
                      </div>
                      <h3 className="text-xl font-bold text-slate-800 mb-2 group-hover:text-indigo-600">{session.subject}</h3>
                      <p className="text-sm text-slate-500 line-clamp-2">{session.analysis?.summary}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Explanation Modal */}
      {explanation && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-indigo-50">
              <div>
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest">Deep Explanation</span>
                <h3 className="text-2xl font-bold text-indigo-900">{explanation.concept.title}</h3>
              </div>
              <button 
                onClick={() => setExplanation(null)}
                className="p-2 hover:bg-white rounded-full text-slate-400 hover:text-slate-600 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-8 overflow-y-auto prose prose-indigo max-w-none">
              <div className="whitespace-pre-wrap text-slate-700 leading-relaxed text-lg">
                {explanation.text.split('\n').map((line, i) => {
                  if (line.startsWith('#')) return <h4 key={i} className="text-xl font-bold text-slate-900 mt-6 mb-2">{line.replace(/^#+\s/, '')}</h4>;
                  if (line.match(/^\d\./)) return <p key={i} className="pl-4 border-l-4 border-indigo-200 my-2">{line}</p>;
                  return <p key={i} className="my-2">{line}</p>;
                })}
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button 
                onClick={() => setExplanation(null)}
                className="px-6 py-2 bg-slate-900 text-white rounded-lg font-bold hover:bg-slate-800 transition-colors"
              >
                Got it!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
