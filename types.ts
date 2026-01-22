
export interface Concept {
  id: string;
  title: string;
  definition: string;
  example: string;
  importance: 'High' | 'Medium' | 'Low';
  tags: string[];
}

export interface NoteAnalysis {
  summary: string;
  concepts: Concept[];
  studyTips: string[];
}

export interface StudySession {
  id: string;
  timestamp: number;
  subject: string;
  content: string;
  analysis: NoteAnalysis | null;
}

export type ViewState = 'upload' | 'concepts' | 'history';
