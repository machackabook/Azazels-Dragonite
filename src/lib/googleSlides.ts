import { ArmyNode, JammingZone, DiagnosticProbe, LogEntry, HardeningMode } from '../types';

export interface SlideBriefingSummary {
  resilienceIndex: number;
  dataRate: number;
  hardening: HardeningMode;
  nodes: ArmyNode[];
  jammingZones: JammingZone[];
  probes: DiagnosticProbe[];
  logs: LogEntry[];
  instanceLabel?: string;
}

export interface CreatedPresentation {
  presentationId: string;
  title: string;
  viewUrl: string;
  embedUrl: string;
}

export async function createTacticalGoogleSlidesBriefing(
  accessToken: string,
  summary: SlideBriefingSummary
): Promise<CreatedPresentation> {
  const dateStr = new Date().toLocaleString();
  const instanceName = summary.instanceLabel || import.meta.env.VITE_INSTANCE_LABEL || 'ALPHA-COMMAND-NEXUS';
  const title = `Tactical Briefing: ${instanceName} (${new Date().toLocaleDateString()})`;

  // 1. Create a blank presentation
  const createResp = await fetch('https://slides.googleapis.com/v1/presentations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      title
    })
  });

  if (!createResp.ok) {
    const errText = await createResp.text();
    throw new Error(`Google Slides API error (${createResp.status}): ${errText}`);
  }

  const presentationData = await createResp.json();
  const presentationId = presentationData.presentationId;
  const titleSlideId = presentationData.slides[0]?.objectId;

  // 2. Perform Batch Update to build slides with telemetry layout
  const requests: any[] = [];

  // A. Format Title Slide
  if (titleSlideId) {
    // Search page elements or populate main title if present
    const slidesListResp = await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (slidesListResp.ok) {
      const pDetails = await slidesListResp.json();
      const firstSlide = pDetails.slides?.[0];
      if (firstSlide?.pageElements) {
        for (const el of firstSlide.pageElements) {
          if (el.shape?.placeholder?.type === 'TITLE' || el.shape?.placeholder?.type === 'CENTERED_TITLE') {
            requests.push({
              insertText: {
                objectId: el.objectId,
                text: `TACTICAL BRIEFING: ${instanceName}\nSWARM COMMAND OVERVIEW`
              }
            });
          } else if (el.shape?.placeholder?.type === 'SUBTITLE') {
            requests.push({
              insertText: {
                objectId: el.objectId,
                text: `Generated: ${dateStr}\nResilience Score: ${Math.round(summary.resilienceIndex)}% | Hardening: ${summary.hardening.toUpperCase()}`
              }
            });
          }
        }
      }
    }
  }

  // B. Create Slide 2: Swarm Network & Node Metrics
  const slide2Id = `slide_swarm_${Date.now()}`;
  requests.push({
    createSlide: {
      objectId: slide2Id,
      insertionIndex: '1',
      slideLayout: {
        predefinedLayout: 'TITLE_AND_BODY'
      }
    }
  });

  // Slide 3: Tactical Incident Logs
  const slide3Id = `slide_logs_${Date.now()}`;
  requests.push({
    createSlide: {
      objectId: slide3Id,
      insertionIndex: '2',
      slideLayout: {
        predefinedLayout: 'TITLE_AND_BODY'
      }
    }
  });

  // Submit slide structural creation batch
  const batchResp = await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ requests })
  });

  if (!batchResp.ok) {
    console.warn('Batch slide creation warning:', await batchResp.text());
  }

  // Populate Slide 2 and Slide 3 with text content
  const fillRequests: any[] = [];
  const updatedPresentation = await (await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  })).json();

  const slides = updatedPresentation.slides || [];
  
  // Fill Slide 2
  const slide2 = slides.find((s: any) => s.objectId === slide2Id);
  if (slide2?.pageElements) {
    const activeCount = summary.nodes.filter(n => n.state === 'active').length;
    const jammedCount = summary.nodes.filter(n => n.state === 'jammed').length;
    const avgBattery = summary.nodes.length > 0 
      ? Math.round(summary.nodes.reduce((s, n) => s + n.battery, 0) / summary.nodes.length)
      : 0;

    for (const el of slide2.pageElements) {
      if (el.shape?.placeholder?.type === 'TITLE') {
        fillRequests.push({
          insertText: {
            objectId: el.objectId,
            text: 'SWARM NODE METRICS & THREAT SPECTRUM'
          }
        });
      } else if (el.shape?.placeholder?.type === 'BODY') {
        fillRequests.push({
          insertText: {
            objectId: el.objectId,
            text: `• Operational Status:\n` +
                  `  - Active Tactical Nodes: ${activeCount} / ${summary.nodes.length}\n` +
                  `  - Jammed/Disrupted Nodes: ${jammedCount}\n` +
                  `  - Active Threat Zones: ${summary.jammingZones.length}\n` +
                  `  - Diagnostic Probes Deployed: ${summary.probes.length}\n\n` +
                  `• Network & Power Diagnostics:\n` +
                  `  - Average Swarm Battery: ${avgBattery}%\n` +
                  `  - Throughput Data Rate: ${summary.dataRate.toFixed(2)} MB/s\n` +
                  `  - Defense Protocol: ${summary.hardening.replace('_', ' ').toUpperCase()}`
          }
        });
      }
    }
  }

  // Fill Slide 3
  const slide3 = slides.find((s: any) => s.objectId === slide3Id);
  if (slide3?.pageElements) {
    const recentLogs = summary.logs.slice(-5).map(l => `[${l.timestamp}] ${l.type.toUpperCase()}: ${l.message}`).join('\n');
    for (const el of slide3.pageElements) {
      if (el.shape?.placeholder?.type === 'TITLE') {
        fillRequests.push({
          insertText: {
            objectId: el.objectId,
            text: 'RECENT TACTICAL INCIDENT LOGS'
          }
        });
      } else if (el.shape?.placeholder?.type === 'BODY') {
        fillRequests.push({
          insertText: {
            objectId: el.objectId,
            text: recentLogs || 'No operational incidents logged.'
          }
        });
      }
    }
  }

  if (fillRequests.length > 0) {
    await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ requests: fillRequests })
    });
  }

  const viewUrl = `https://docs.google.com/presentation/d/${presentationId}/edit`;
  const embedUrl = `https://docs.google.com/presentation/d/${presentationId}/embed?start=false&loop=false&delayms=3000`;

  return {
    presentationId,
    title,
    viewUrl,
    embedUrl
  };
}
