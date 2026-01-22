
import React from 'react';
import { Concept } from '../types';

interface ConceptCardProps {
  concept: Concept;
  onExplain: (concept: Concept) => void;
}

const ConceptCard: React.FC<ConceptCardProps> = ({ concept, onExplain }) => {
  const importanceColor = {
    High: 'bg-red-100 text-red-700 border-red-200',
    Medium: 'bg-orange-100 text-orange-700 border-orange-200',
    Low: 'bg-green-100 text-green-700 border-green-200'
  }[concept.importance];

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-3">
        <h3 className="text-lg font-bold text-slate-800">{concept.title}</h3>
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${importanceColor}`}>
          {concept.importance} Priority
        </span>
      </div>
      
      <p className="text-slate-600 text-sm mb-4 line-clamp-3">
        {concept.definition}
      </p>
      
      <div className="bg-slate-50 rounded-lg p-3 mb-4">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Example</span>
        <p className="text-slate-700 text-sm italic">
          "{concept.example}"
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {concept.tags.map(tag => (
          <span key={tag} className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded">
            #{tag}
          </span>
        ))}
      </div>

      <button
        onClick={() => onExplain(concept)}
        className="w-full py-2 px-4 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
      >
        Deep Explanation
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>
    </div>
  );
};

export default ConceptCard;
