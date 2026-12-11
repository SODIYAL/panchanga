import { serve } from "./_vercel.js";
// GET /api/kundali-report
export default function handler(req: any, res: any): void {
  serve("kundali-report", req, res);
}
