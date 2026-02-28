/**
 * Example component showing how to integrate audio extraction with voice cloning
 * Drop this into your video player or use as a reference
 */

import React, { useState, useRef } from 'react';
import useAudioExtraction from '@/lib/useAudioExtraction';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import axios from 'axios';

export function AudioExtractionWithVoiceClone() {
  const fileInputRef = useRef(null);
  const {
    extractAudio,
    getAudioAsFile,
    extractedAudio,
    extractedFileName,
    isExtracting,
    error,
    savedAudios,
  } = useAudioExtraction();

  const [isCreatingVoice, setIsCreatingVoice] = useState(false);
  const [voiceCreationError, setVoiceCreationError] = useState(null);
  const [voiceCloneResponse, setVoiceCloneResponse] = useState(null);

  /**
   * Handle video file selection and extract audio
   */
  const handleVideoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const result = await extractAudio(file);
    if (result.success) {
      console.log('Audio ready for voice cloning:', result.fileName);
    }
  };

  /**
   * Create voice clone using extracted audio
   * Then optionally place a call
   */
  const handleCreateVoiceAndCall = async (e) => {
    e.preventDefault();
    setVoiceCreationError(null);
    setIsCreatingVoice(true);

    try {
      const audioFile = getAudioAsFile();
      if (!audioFile) {
        setVoiceCreationError('No audio extracted. Please upload a video first.');
        setIsCreatingVoice(false);
        return;
      }

      // Get form data
      const voiceName = document.getElementById('voiceName')?.value || 'Cloned Voice';
      const phoneNumber = document.getElementById('phoneNumber')?.value;
      const patientName = document.getElementById('patientName')?.value || 'Student';

      // Build FormData
      const formData = new FormData();
      formData.append('files', audioFile); // Extracted audio file
      formData.append('voiceName', voiceName);
      formData.append('voiceDescription', `Voice cloned from video: ${extractedFileName}`);
      formData.append('accent', 'indian');
      formData.append('gender', 'neutral');
      formData.append('tone', 'professional');

      // Add phone call info if provided
      if (phoneNumber) {
        formData.append('phoneNumber', phoneNumber);
        formData.append('patientName', patientName);
      }

      console.log('Creating voice clone and assistant...');

      // Call the complete workflow endpoint
      const response = await axios.post(
        'http://localhost:3001/api/workflow/complete-workflow',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        }
      );

      setVoiceCloneResponse(response.data);

      if (response.data.success) {
        console.log('Voice cloned successfully!');
        if (response.data.call?.success) {
          console.log('Call placed:', response.data.call.callId);
          alert(`Call placed! Call ID: ${response.data.call.callId}`);
        } else if (phoneNumber) {
          console.log('Voice cloned but call failed');
        }
      }
    } catch (err) {
      const errMsg = err.response?.data?.message || err.message;
      setVoiceCreationError(errMsg);
      console.error('Voice creation error:', errMsg);
    } finally {
      setIsCreatingVoice(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardContent className="p-6">
        <div className="space-y-6">
          {/* Step 1: Upload Video */}
          <div>
            <h3 className="font-semibold mb-3">Step 1: Upload Video</h3>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleVideoUpload}
              disabled={isExtracting}
              className="block w-full text-sm border rounded p-2"
            />
            {isExtracting && <p className="text-blue-600 mt-2">Extracting audio...</p>}
            {extractedFileName && (
              <p className="text-green-600 mt-2">✓ Audio extracted: {extractedFileName}</p>
            )}
            {error && <p className="text-red-600 mt-2">Error: {error}</p>}
          </div>

          {/* Step 2: Configure Voice Clone */}
          {extractedAudio && (
            <form onSubmit={handleCreateVoiceAndCall} className="space-y-4">
              <div>
                <h3 className="font-semibold mb-3">Step 2: Configure Voice Clone</h3>

                <div className="space-y-3">
                  <div>
                    <label htmlFor="voiceName" className="block text-sm font-medium mb-1">
                      Voice Name *
                    </label>
                    <input
                      id="voiceName"
                      type="text"
                      placeholder="e.g., Teacher Voice"
                      defaultValue="Cloned Voice"
                      className="w-full border rounded px-3 py-2"
                    />
                  </div>

                  <div>
                    <label htmlFor="phoneNumber" className="block text-sm font-medium mb-1">
                      Phone Number (Optional - to place call)
                    </label>
                    <input
                      id="phoneNumber"
                      type="tel"
                      placeholder="+919876543210"
                      className="w-full border rounded px-3 py-2"
                    />
                  </div>

                  {document.getElementById('phoneNumber')?.value && (
                    <div>
                      <label htmlFor="patientName" className="block text-sm font-medium mb-1">
                        Patient/Student Name
                      </label>
                      <input
                        id="patientName"
                        type="text"
                        placeholder="John Doe"
                        defaultValue="Student"
                        className="w-full border rounded px-3 py-2"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Step 3: Create & Call */}
              <div>
                <h3 className="font-semibold mb-3">Step 3: Execute</h3>
                <Button
                  type="submit"
                  disabled={isCreatingVoice}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded"
                >
                  {isCreatingVoice ? 'Processing...' : 'Clone Voice & Place Call'}
                </Button>
              </div>

              {voiceCreationError && (
                <div className="bg-red-50 border border-red-200 rounded p-3 text-red-600">
                  {voiceCreationError}
                </div>
              )}

              {voiceCloneResponse?.success && (
                <div className="bg-green-50 border border-green-200 rounded p-3 text-green-700">
                  <div className="font-semibold mb-2">✓ Success!</div>
                  <div className="text-sm space-y-1">
                    <p>Voice ID: {voiceCloneResponse.voice?.voiceId}</p>
                    <p>Assistant ID: {voiceCloneResponse.assistant?.assistantId}</p>
                    {voiceCloneResponse.call?.callId && (
                      <p>Call ID: {voiceCloneResponse.call.callId}</p>
                    )}
                  </div>
                </div>
              )}
            </form>
          )}

          {/* Debug: Show saved audios */}
          {savedAudios.length > 0 && (
            <div className="text-xs text-gray-500 mt-6 pt-4 border-t">
              <p className="font-semibold mb-2">Saved in browser storage:</p>
              <ul className="list-disc list-inside space-y-1">
                {savedAudios.map((audio) => (
                  <li key={audio}>{audio}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default AudioExtractionWithVoiceClone;
