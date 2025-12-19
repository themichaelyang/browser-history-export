// Cross-browser compatibility: Use browser API if available, otherwise fall back to chrome
const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

document.getElementById('exportBtn').addEventListener('click', exportHistory);

async function exportHistory() {
  const exportBtn = document.getElementById('exportBtn');
  const statusDiv = document.getElementById('status');
  const progressDiv = document.getElementById('progress');
  const timeRange = parseInt(document.getElementById('timeRange').value);
  const format = document.getElementById('exportFormat').value;
  
  exportBtn.disabled = true;
  statusDiv.textContent = 'Fetching history...';
  progressDiv.textContent = '';
  
  try {
    // Calculate start time based on selected range
    const endTime = Date.now();
    const startTime = timeRange === 0 ? 0 : endTime - (timeRange * 24 * 60 * 60 * 1000);
    
    // Fetch history
    const historyItems = await browserAPI.history.search({
      text: '',
      startTime: startTime,
      endTime: endTime,
      maxResults: 0 // 0 means no limit
    });
    
    statusDiv.textContent = `Found ${historyItems.length} URLs. Fetching all visits...`;
    
    // Fetch all visits for each URL
    const allVisits = [];
    let processed = 0;
    
    for (const item of historyItems) {
      const visits = await browserAPI.history.getVisits({ url: item.url });
      
      // Filter visits by time range
      const filteredVisits = visits.filter(visit => {
        return visit.visitTime >= startTime && visit.visitTime <= endTime;
      });
      
      for (const visit of filteredVisits) {
        allVisits.push({
          url: item.url,
          title: item.title,
          visitTime: visit.visitTime,
          visitDate: new Date(visit.visitTime).toISOString(),
          transition: visit.transition,
          visitId: visit.visitId,
          referringVisitId: visit.referringVisitId
        });
      }
      
      processed++;
      if (processed % 100 === 0) {
        progressDiv.textContent = `Processing: ${processed}/${historyItems.length} URLs...`;
      }
    }
    
    statusDiv.textContent = `Found ${allVisits.length} total visits. Preparing export...`;
    
    // Sort by timestamp (most recent first)
    allVisits.sort((a, b) => b.visitTime - a.visitTime);
    
    // Export based on selected format
    let blob;
    let filename;
    
    if (format === 'json') {
      blob = new Blob([JSON.stringify(allVisits, null, 2)], { type: 'application/json' });
      filename = `chrome-history-visits-${new Date().toISOString().split('T')[0]}.json`;
    } else {
      // CSV format
      let csv = 'URL,Title,Visit Time (ISO),Visit Time (Timestamp),Transition,Visit ID,Referring Visit ID\n';
      
      allVisits.forEach(visit => {
        const url = escapeCsvField(visit.url);
        const title = escapeCsvField(visit.title);
        const isoDate = visit.visitDate;
        const timestamp = visit.visitTime;
        const transition = visit.transition;
        const visitId = visit.visitId;
        const referringVisitId = visit.referringVisitId;
        
        csv += `${url},${title},${isoDate},${timestamp},${transition},${visitId},${referringVisitId}\n`;
      });
      
      blob = new Blob([csv], { type: 'text/csv' });
      filename = `chrome-history-visits-${new Date().toISOString().split('T')[0]}.csv`;
    }
    
    // Download the file
    const url = URL.createObjectURL(blob);
    await browserAPI.downloads.download({
      url: url,
      filename: filename,
      saveAs: true
    });
    
    statusDiv.textContent = `Successfully exported ${allVisits.length} visits!`;
    progressDiv.textContent = `File: ${filename}`;
    
    // Clean up
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    
  } catch (error) {
    statusDiv.textContent = `Error: ${error.message}`;
    console.error('Export error:', error);
  } finally {
    exportBtn.disabled = false;
  }
}

function escapeCsvField(field) {
  if (field === null || field === undefined) {
    return '""';
  }
  
  const stringField = String(field);
  
  // If field contains comma, quote, or newline, wrap in quotes and escape quotes
  if (stringField.includes(',') || stringField.includes('"') || stringField.includes('\n')) {
    return '"' + stringField.replace(/"/g, '""') + '"';
  }
  
  return stringField;
}
