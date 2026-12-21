// src/components/ui/RichTextEditor.tsx
import React, { useCallback, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Link from '@tiptap/extension-link';
import { 
  Bold, 
  Italic, 
  Underline, 
  List, 
  ListOrdered, 
  Quote, 
  Code, 
  LinkIcon
} from 'lucide-react';

interface RichTextEditorProps {
  content?: string;
  onUpdate?: (content: string) => void;
  placeholder?: string;
  className?: string;
}

const RichTextEditor: React.FC<RichTextEditorProps> = ({ 
  content = '', 
  onUpdate, 
  placeholder = 'Write something...',
  className = ''
}) => {
  const [isLinkActive, setIsLinkActive] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder,
      }),
      Link.configure({
        openOnClick: false,
      }),
    ],
    content,
    onUpdate: ({ editor }) => {
      onUpdate?.(editor.getHTML());
    },
  });

  const setLink = useCallback(() => {
    if (isLinkActive) {
      editor?.chain().focus().unsetLink().run();
      setIsLinkActive(false);
      setLinkUrl('');
    } else if (linkUrl) {
      editor?.chain().focus().setLink({ href: linkUrl }).run();
      setIsLinkActive(true);
    }
  }, [editor, isLinkActive, linkUrl]);

  if (!editor) {
    return null;
  }

  return (
    <div className={`border border-cyan-500/30 rounded-lg overflow-hidden ${className}`}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 p-2 bg-black/20 border-b border-cyan-500/30">
        <button
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={`p-2 rounded ${editor.isActive('bold') ? 'bg-primary/20 text-primary' : 'text-neutral-400 hover:text-white'}`}
          title="Bold"
        >
          <Bold size={16} />
        </button>
        
        <button
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={`p-2 rounded ${editor.isActive('italic') ? 'bg-primary/20 text-primary' : 'text-neutral-400 hover:text-white'}`}
          title="Italic"
        >
          <Italic size={16} />
        </button>
        
        <button
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          className={`p-2 rounded ${editor.isActive('underline') ? 'bg-primary/20 text-primary' : 'text-neutral-400 hover:text-white'}`}
          title="Underline"
        >
          <Underline size={16} />
        </button>
        
        <div className="w-px h-6 bg-neutral-700 mx-1"></div>
        
        <button
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={`p-2 rounded ${editor.isActive('bulletList') ? 'bg-primary/20 text-primary' : 'text-neutral-400 hover:text-white'}`}
          title="Bullet List"
        >
          <List size={16} />
        </button>
        
        <button
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={`p-2 rounded ${editor.isActive('orderedList') ? 'bg-primary/20 text-primary' : 'text-neutral-400 hover:text-white'}`}
          title="Numbered List"
        >
          <ListOrdered size={16} />
        </button>
        
        <div className="w-px h-6 bg-neutral-700 mx-1"></div>
        
        <button
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={`p-2 rounded ${editor.isActive('blockquote') ? 'bg-primary/20 text-primary' : 'text-neutral-400 hover:text-white'}`}
          title="Quote"
        >
          <Quote size={16} />
        </button>
        
        <button
          onClick={() => editor.chain().focus().setCode().run()}
          className={`p-2 rounded ${editor.isActive('code') ? 'bg-primary/20 text-primary' : 'text-neutral-400 hover:text-white'}`}
          title="Code"
        >
          <Code size={16} />
        </button>
        
        <div className="w-px h-6 bg-neutral-700 mx-1"></div>
        
        <div className="flex items-center">
          <input
            type="text"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="Paste link..."
            className="px-2 py-1 text-sm bg-black/30 border border-cyan-500/30 rounded-l text-white w-40"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setLink();
              }
            }}
          />
          <button
            onClick={setLink}
            className={`p-2 rounded-r ${isLinkActive ? 'bg-primary/20 text-primary' : 'bg-neutral-800 text-neutral-400 hover:text-white'}`}
            title={isLinkActive ? "Remove link" : "Add link"}
          >
            <LinkIcon size={16} />
          </button>
        </div>
      </div>
      
      {/* Editor Content */}
      <div className="p-2 bg-black/10 min-h-[200px] max-h-[400px] overflow-y-auto">
        <EditorContent 
          editor={editor} 
          className="prose prose-invert max-w-none"
        />
      </div>
    </div>
  );
};

export default RichTextEditor;