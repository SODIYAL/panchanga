import { serve } from "./_vercel.js";
// GET /api/kundali-chart
export default function handler(req: any, res: any): void {
  serve("kundali-chart", req, res);
}
