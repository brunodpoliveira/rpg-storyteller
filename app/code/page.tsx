import { promises as fs } from 'fs'
import path from 'path'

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
              files.push({
                path: relativePath.replace(/\\/g, '/'),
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

export default async function CodePage() {
  const projectPath = process.cwd()
  const files = await getAllFiles(projectPath, projectPath)
  
  // Sort files by path for better organization
  const sortedFiles = files.sort((a, b) => a.path.localeCompare(b.path))
  
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">RPG Storyteller - Complete Source Code</h1>
          <p className="text-slate-400">
            Total Files: {files.length} | 
            Total Size: ~{Math.round(files.reduce((acc, f) => acc + f.content.length, 0) / 1024)}KB
          </p>
          <div className="mt-4">
            <a 
              href="/" 
              className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-white font-medium transition-colors"
            >
              ← Back to App
            </a>
          </div>
        </div>

        <div className="space-y-8">
          {sortedFiles.map((file, index) => (
            <div key={index} className="border border-slate-700 rounded-lg overflow-hidden">
              <div className="bg-slate-800 px-4 py-3 border-b border-slate-700">
                <h2 className="text-lg font-semibold text-amber-400">
                  📄 {file.path}
                </h2>
                <p className="text-sm text-slate-400">
                  {file.content.split('\n').length} lines | {Math.round(file.content.length / 1024)}KB
                </p>
              </div>
              <div className="bg-slate-950">
                <pre className="p-4 overflow-x-auto text-sm font-mono leading-relaxed">
                  <code className="text-slate-200">{file.content}</code>
                </pre>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 p-6 bg-slate-800 rounded-lg">
          <h2 className="text-xl font-bold mb-4">Setup Instructions</h2>
          <div className="space-y-4 text-slate-300">
            <div>
              <h3 className="font-semibold text-amber-400">1. Install dependencies:</h3>
              <pre className="mt-1 p-2 bg-slate-900 rounded text-sm"><code>yarn install</code></pre>
            </div>
            <div>
              <h3 className="font-semibold text-amber-400">2. Set up environment variables:</h3>
              <pre className="mt-1 p-2 bg-slate-900 rounded text-sm"><code>{`DATABASE_URL="postgresql://username:password@localhost:5432/rpg_storyteller"
NEXTAUTH_SECRET="your-nextauth-secret"
ABACUSAI_API_KEY="your-api-key"`}</code></pre>
            </div>
            <div>
              <h3 className="font-semibold text-amber-400">3. Set up database:</h3>
              <pre className="mt-1 p-2 bg-slate-900 rounded text-sm"><code>{`yarn prisma generate
yarn prisma db push
yarn prisma db seed`}</code></pre>
            </div>
            <div>
              <h3 className="font-semibold text-amber-400">4. Run development server:</h3>
              <pre className="mt-1 p-2 bg-slate-900 rounded text-sm"><code>yarn dev</code></pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}