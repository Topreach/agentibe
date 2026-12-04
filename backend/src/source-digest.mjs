import{createHash}from'node:crypto';
// Inventory entries are explicitly allowlisted UTF-8 source files. Git may use CRLF on Windows.
export const sourceDigest=bytes=>createHash('sha256').update(bytes.toString('utf8').replace(/\r\n/g,'\n'),'utf8').digest('hex');
