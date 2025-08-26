Setup Instructions
1. Install dependencies:
yarn install
2. Set up environment variables:
DATABASE_URL="postgresql://username:password@localhost:5432/rpg_storyteller"
NEXTAUTH_SECRET="your-nextauth-secret"
ABACUSAI_API_KEY="your-api-key"
3. Set up database:
yarn prisma generate
yarn prisma db push
yarn prisma db seed
4. Run development server:
yarn dev