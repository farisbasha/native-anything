import { ApolloServer } from '@apollo/server';
const server = new ApolloServer({ typeDefs: '', resolvers: {} });
export default function handler(req: any, res: any) {
  return server;
}
