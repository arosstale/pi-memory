/**
 * pi-memory - Simple persistent memory
 * MVI: One file, no deps, simple JSON storage
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';

const MEMORY_DIR = join(homedir(), '.pi', 'memory');
const MEMORY_FILE = join(MEMORY_DIR, 'facts.json');

// Ensure directory exists
function ensureDir() {
  if (!existsSync(MEMORY_DIR)) {
    mkdirSync(MEMORY_DIR, { recursive: true });
  }
}

// Load memory
function loadMemory() {
  ensureDir();
  try {
    if (existsSync(MEMORY_FILE)) {
      return JSON.parse(readFileSync(MEMORY_FILE, 'utf8'));
    }
  } catch {}
  return { facts: [], lastUpdated: null };
}

// Save memory
function saveMemory(data) {
  ensureDir();
  data.lastUpdated = new Date().toISOString();
  writeFileSync(MEMORY_FILE, JSON.stringify(data, null, 2));
}

// Remember a fact
export function remember({ key, value, tags = [] }) {
  const mem = loadMemory();
  
  // Check if key exists, update it
  const existing = mem.facts.findIndex(f => f.key === key);
  if (existing >= 0) {
    mem.facts[existing] = { key, value, tags, updated: new Date().toISOString() };
  } else {
    mem.facts.push({ key, value, tags, created: new Date().toISOString() });
  }
  
  saveMemory(mem);
  return { success: true, key, stored: mem.facts.length };
}

// Forget a fact
export function forget({ key }) {
  const mem = loadMemory();
  const before = mem.facts.length;
  mem.facts = mem.facts.filter(f => f.key !== key);
  saveMemory(mem);
  return { success: true, key, remaining: mem.facts.length };
}

// Recall facts
export function recalls({ query, limit = 10 }) {
  const mem = loadMemory();
  
  if (!query) {
    return { facts: mem.facts.slice(0, limit), total: mem.facts.length };
  }
  
  const q = query.toLowerCase();
  const results = mem.facts.filter(f => 
    f.key.toLowerCase().includes(q) ||
    f.value.toLowerCase().includes(q) ||
    (f.tags && f.tags.some(t => t.toLowerCase().includes(q)))
  );
  
  return { facts: results.slice(0, limit), total: results.length, matched: results.length };
}

// Search memory
export function search({ query, limit = 20 }) {
  const mem = loadMemory();
  
  if (!query) {
    return { results: [], query: 'required' };
  }
  
  const q = query.toLowerCase();
  const results = mem.facts
    .filter(f => 
      f.key.toLowerCase().includes(q) ||
      f.value.toLowerCase().includes(q) ||
      (f.tags && f.tags.some(t => t.toLowerCase().includes(q)))
    )
    .map(f => ({
      key: f.key,
      snippet: f.value.slice(0, 200),
      tags: f.tags
    }))
    .slice(0, limit);
  
  return { query, results, count: results.length };
}

// Update a fact
export function updateMemory({ key, value, tags }) {
  const mem = loadMemory();
  const idx = mem.facts.findIndex(f => f.key === key);
  
  if (idx < 0) {
    return { success: false, error: 'Key not found' };
  }
  
  mem.facts[idx] = {
    ...mem.facts[idx],
    value: value || mem.facts[idx].value,
    tags: tags || mem.facts[idx].tags,
    updated: new Date().toISOString()
  };
  
  saveMemory(mem);
  return { success: true, key };
}

// Clear all memory
export function clearMemory() {
  saveMemory({ facts: [], lastUpdated: null });
  return { cleared: true };
}

// Export memory
export function exportMemory({ format = 'json' }) {
  const mem = loadMemory();
  
  if (format === 'json') {
    return mem;
  }
  
  if (format === 'text') {
    return mem.facts.map(f => 
      `# ${f.key}\n${f.tags ? 'Tags: ' + f.tags.join(', ') : ''}\n\n${f.value}\n`
    ).join('\n---\n\n');
  }
  
  return { error: 'Format not supported', supported: ['json', 'text'] };
}

// Import memory
export function importMemory({ data, mode = 'merge' }) {
  const mem = loadMemory();
  
  let imported;
  try {
    imported = typeof data === 'string' ? JSON.parse(data) : data;
  } catch {
    return { success: false, error: 'Invalid JSON' };
  }
  
  if (mode === 'merge') {
    // Merge facts, newer wins
    imported.facts?.forEach(fact => {
      const idx = mem.facts.findIndex(f => f.key === fact.key);
      if (idx >= 0) {
        // Keep newer
        const existing = mem.facts[idx];
        const incoming = fact;
        if (new Date(incoming.updated || 0) > new Date(existing.updated || 0)) {
          mem.facts[idx] = fact;
        }
      } else {
        mem.facts.push(fact);
      }
    });
  } else if (mode === 'replace') {
    mem.facts = imported.facts || [];
  }
  
  saveMemory(mem);
  return { success: true, count: mem.facts.length };
}

// Main command
export async function memoryCommand(args) {
  const action = args[0];
  
  switch (action) {
    case 'remember':
      return remember({ key: args[1], value: args.slice(2).join(' ') });
    case 'forget':
      return forget({ key: args[1] });
    case 'recall':
      return recalls({ query: args.slice(1).join(' ') });
    case 'search':
      return search({ query: args.slice(1).join(' ') });
    case 'update':
      return updateMemory({ key: args[1], value: args.slice(2).join(' ') });
    case 'export':
      return exportMemory({ format: args[1] || 'json' });
    case 'import':
      return importMemory({ data: args[1] });
    case 'clear':
      return clearMemory();
    case 'list':
      return recalls({ limit: 50 });
    default:
      return {
        commands: [
          'pi memory remember <key> <value>',
          'pi memory forget <key>',
          'pi memory recall [query]',
          'pi memory search <query>',
          'pi memory update <key> <value>',
          'pi memory export [json|text]',
          'pi memory import <json>',
          'pi memory clear',
          'pi memory list'
        ]
      };
  }
}