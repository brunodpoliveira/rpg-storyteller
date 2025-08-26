import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import JSZip from 'jszip'
import { promises as fs } from 'fs'
import path from 'path'

export const dynamic = "force-dynamic"

async function getAllFiles(dirPath: string, basePath: string): Promise<Array<{ path: string, content: string }>> {
  const files: Array<{ path: string, content: string }> = []
  
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true })
    
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name)
      const relativePath = path.relative(basePath, fullPath)
      
      // Skip certain directories and files
      if (entry.name === 'node_modules' || 
          entry.name === '.next' || 
          entry.name === '.build' ||
          entry.name === '.git' ||
          entry.name === 'dist' ||
          entry.name === 'coverage' ||
          entry.name === '.yarn' ||
          entry.name.startsWith('.env') && entry.name !== '.env.example') {
        continue
      }
      
      if (entry.isDirectory()) {
        const subFiles = await getAllFiles(fullPath, basePath)
        files.push(...subFiles)
      } else {
        try {
          // Include all text-based source files
          const ext = path.extname(entry.name).toLowerCase()
          const textExtensions = [
            '.js', '.jsx', '.ts', '.tsx', '.json', '.md', '.txt', '.css', '.scss',
            '.html', '.xml', '.yml', '.yaml', '.sql', '.prisma', '.env.example',
            '.gitignore', '.eslintrc', '.prettierrc', '.editorconfig', '.nvmrc',
            '.lock', '.config', '.conf', '.ini', '.toml', '.properties'
          ]
          
          const isTextFile = textExtensions.includes(ext) || 
                           entry.name === 'README' || 
                           entry.name === 'LICENSE' ||
                           entry.name === 'Dockerfile' ||
                           entry.name === 'Makefile' ||
                           entry.name.startsWith('.') && !entry.name.includes('.') ||
                           entry.name === 'package.json' ||
                           entry.name === 'tsconfig.json' ||
                           entry.name === 'next.config.js' ||
                           entry.name === 'tailwind.config.js' ||
                           entry.name === 'postcss.config.js'
          
          if (isTextFile) {
            try {
              const content = await fs.readFile(fullPath, 'utf-8')
              // Only add if it's actually readable as UTF-8
              files.push({
                path: relativePath.replace(/\\/g, '/'), // Normalize path separators
                content: content
              })
            } catch (readError) {
              console.log(`Could not read ${relativePath} as text file, skipping`)
            }
          }
        } catch (error) {
          console.log(`Skipping file ${relativePath}: ${error}`)
        }
      }
    }
  } catch (error) {
    console.error(`Error reading directory ${dirPath}:`, error)
  }
  
  return files
}

export async function GET(request: NextRequest) {
  try {
    // Allow anyone to export the project code - no authentication required

    const projectPath = process.cwd()
    const files = await getAllFiles(projectPath, projectPath)
    
    const zip = new JSZip()
    
    // Add project files to zip
    files.forEach(file => {
      zip.file(file.path, file.content)
    })
    
    // Add a comprehensive README for the exported project
    const fileList = files.map(f => `- ${f.path}`).join('\n')
    const exportReadme = `# RPG Storyteller - Exported Project

This is your complete RPG Storyteller project source code.

## Project Overview

RPG Storyteller is a full-stack Next.js application that provides AI-powered RPG storytelling experiences with multiple advanced language models.

## Files Included (${files.length} total)

${fileList}

## Setup Instructions

1. **Install dependencies:**
   \`\`\`bash
   yarn install
   \`\`\`

2. **Set up your environment variables:**
   - Copy \`.env.example\` to \`.env\` (if available)
   - Add your database URL and API keys:
     - \`DATABASE_URL\` - PostgreSQL connection string
     - \`NEXTAUTH_SECRET\` - Random secret for NextAuth.js
     - \`ABACUSAI_API_KEY\` - API key for AI model access

3. **Set up the database:**
   \`\`\`bash
   yarn prisma generate
   yarn prisma db push
   yarn prisma db seed
   \`\`\`

4. **Run the development server:**
   \`\`\`bash
   yarn dev
   \`\`\`

5. **Open your browser:**
   Navigate to \`http://localhost:3000\`

## Key Features

- **AI-Powered Storytelling**: Integration with multiple advanced AI models (GPT-5, Claude 3.5 Sonnet, etc.)
- **User Authentication**: Complete signup/login system with NextAuth.js
- **Custom Model Selection**: Choose between different AI models for different storytelling styles
- **Prompt Engineering**: Edit and customize AI system prompts
- **Database Integration**: PostgreSQL with Prisma ORM
- **Real-time Chat**: Streaming AI responses
- **Message Management**: Edit, delete, and reroll AI responses
- **Conversation History**: Persistent conversation storage per user
- **Responsive Design**: Works on desktop and mobile devices

## Technology Stack

- **Frontend**: Next.js 14, React 18, TypeScript
- **Styling**: Tailwind CSS, Framer Motion
- **UI Components**: Radix UI, Custom components
- **Authentication**: NextAuth.js with credentials provider
- **Database**: PostgreSQL with Prisma ORM
- **AI Integration**: Custom API routes for multiple AI providers
- **Deployment**: Ready for Vercel/Netlify deployment

## Project Structure

- \`app/\` - Next.js App Router structure
- \`components/\` - React components
- \`lib/\` - Utility functions and configurations
- \`prisma/\` - Database schema and migrations
- \`types/\` - TypeScript type definitions

## Environment Variables Required

\`\`\`env
DATABASE_URL="your-postgresql-connection-string"
NEXTAUTH_SECRET="your-nextauth-secret"
ABACUSAI_API_KEY="your-api-key"
\`\`\`

## Development Commands

- \`yarn dev\` - Start development server
- \`yarn build\` - Build for production
- \`yarn start\` - Start production server
- \`yarn lint\` - Run ESLint
- \`yarn prisma studio\` - Open Prisma Studio

## Deployment

This project is ready to deploy to platforms like:
- Vercel (recommended for Next.js)
- Netlify
- Railway
- Heroku

Make sure to set up your environment variables in your deployment platform.

---

**Exported on:** ${new Date().toISOString()}
**Total Files:** ${files.length}
**Project Size:** ~${Math.round(files.reduce((acc, f) => acc + f.content.length, 0) / 1024)}KB of source code
`
    
    zip.file('README-EXPORT.md', exportReadme)
    
    // Generate the zip file
    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' })
    
    // Return the zip file
    return new NextResponse(zipBuffer, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="rpg-storyteller-project.zip"',
        'Content-Length': zipBuffer.length.toString()
      }
    })
    
  } catch (error) {
    console.error('Export error:', error)
    return NextResponse.json(
      { error: 'Failed to export project' },
      { status: 500 }
    )
  }
}