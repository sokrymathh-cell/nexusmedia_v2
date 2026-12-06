import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, Check, Globe } from 'lucide-react';
import { COUNTRY_LIST, getCountryFlag } from '../utils/helpers';
import { CountryFlag } from './CountryFlag';

interface CountrySelectProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export const CountrySelect: React.FC<CountrySelectProps> = ({
  value,
  onChange,
  placeholder = 'Select country or type...',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const currentFlag = getCountryFlag(value);

  const filteredCountries = useMemo(() => {
    if (!searchQuery.trim()) return COUNTRY_LIST;
    const q = searchQuery.toLowerCase().trim();
    return COUNTRY_LIST.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.flag.includes(q)
    );
  }, [searchQuery]);

  const handleSelect = (countryName: string) => {
    onChange(countryName);
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleCustomInput = (customVal: string) => {
    onChange(customVal);
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {/* Trigger Button / Input Display */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700/90 hover:border-emerald-500/70 text-zinc-100 text-sm focus:border-emerald-500 outline-none flex items-center justify-between gap-2.5 transition-all cursor-pointer text-left shadow-sm group"
      >
        <div className="flex items-center gap-2.5 truncate">
          <CountryFlag nationality={value} size="sm" />
          <span className={`truncate font-medium ${value ? 'text-zinc-100' : 'text-zinc-500'}`}>
            {value || placeholder}
          </span>
        </div>
        <ChevronDown className={`w-4 h-4 text-zinc-400 group-hover:text-emerald-400 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180 text-emerald-400' : ''}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1.5 z-50 rounded-2xl bg-zinc-900 border border-zinc-700/90 shadow-2xl backdrop-blur-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Search Header */}
          <div className="p-2.5 border-b border-zinc-800/80 bg-zinc-950/80">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  handleCustomInput(e.target.value);
                }}
                placeholder="Search country or type custom..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 outline-none"
              />
            </div>
          </div>

          {/* Country List Items */}
          <div className="max-h-60 overflow-y-auto p-1.5 space-y-1 scrollbar-thin scrollbar-thumb-zinc-700">
            {filteredCountries.length > 0 ? (
              filteredCountries.map((c) => {
                const isSelected = value?.toLowerCase() === c.name.toLowerCase();
                return (
                  <button
                    key={`${c.code}-${c.name}`}
                    type="button"
                    onClick={() => handleSelect(c.name)}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer text-left ${
                      isSelected
                        ? 'bg-emerald-500 text-zinc-950 font-bold'
                        : 'text-zinc-200 hover:bg-zinc-800/90 hover:text-emerald-400'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <CountryFlag nationality={c.name} size="sm" />
                      <span>{c.name}</span>
                      <span className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded ${isSelected ? 'bg-zinc-950/20 text-zinc-950' : 'bg-zinc-800 text-zinc-400'}`}>
                        {c.code}
                      </span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </button>
                );
              })
            ) : (
              <div className="p-3 text-center space-y-2">
                <p className="text-xs text-zinc-400">
                  Use custom nationality: <span className="text-emerald-400 font-semibold">"{searchQuery}"</span>
                </p>
                <button
                  type="button"
                  onClick={() => handleSelect(searchQuery)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-bold hover:bg-emerald-400 cursor-pointer"
                >
                  Set as "{searchQuery}"
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
