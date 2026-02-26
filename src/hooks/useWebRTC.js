import { useRef, useCallback } from "react";

const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

/**
 * WebRTC hook for Admin Dashboard
 *
 * Flow:
 * 1. Admin calls connectToStation(stationSocketId)
 * 2. Admin emits "request-screen" to server
 * 3. Station captures screen, creates OFFER, sends to admin via server
 * 4. Admin receives offer, sets remoteDescription, creates ANSWER
 * 5. Admin sends answer back to station via server
 * 6. ICE candidates are exchanged
 * 7. Video stream arrives via ontrack
 */
export function useWebRTC({ emit, on, off }) {
  const pcRef = useRef(null);
  const currentStationRef = useRef(null);
  const cleanupHandlersRef = useRef(null);

  const cleanup = useCallback(() => {
    // Remove socket listeners
    if (cleanupHandlersRef.current) {
      const { handleOffer, handleIceCandidate } = cleanupHandlersRef.current;
      off("offer", handleOffer);
      off("icecandidate", handleIceCandidate);
      cleanupHandlersRef.current = null;
    }

    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    currentStationRef.current = null;
  }, [off]);

  const connectToStation = useCallback(
    (stationSocketId) => {
      return new Promise((resolve, reject) => {
        cleanup();
        currentStationRef.current = stationSocketId;

        const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
        pcRef.current = pc;

        // NO addTransceiver here - station will addTrack in its offer
        // so admin's PC will automatically know to receive video

        pc.onicecandidate = (e) => {
          if (e.candidate) {
            emit("icecandidate", {
              stationSocketId,
              candidate: {
                candidate: e.candidate.candidate,
                sdpMid: e.candidate.sdpMid,
                sdpMLineIndex: e.candidate.sdpMLineIndex,
              },
            });
          }
        };

        pc.ontrack = (e) => {
          console.log("✅ Received track from station", e.streams[0]);
          if (e.streams[0]) {
            resolve(e.streams[0]);
          }
        };

        pc.oniceconnectionstatechange = () => {
          console.log("ICE state:", pc.iceConnectionState);
          if (pc.iceConnectionState === "failed") {
            reject(new Error("ICE connection failed"));
          }
        };

        // Handle OFFER from station → create ANSWER
        const handleOffer = ({ stationSocketId: fromId, sdp }) => {
          if (fromId !== stationSocketId) return;

          // Validate
          if (!sdp || !sdp.type || !sdp.sdp) {
            console.error("Invalid offer SDP:", sdp);
            return;
          }

          // Only accept offer when in correct state
          if (pc.signalingState !== "stable") {
            console.log("Ignoring offer, signaling state:", pc.signalingState);
            return;
          }

          console.log("📥 Received offer from station, creating answer...");

          pc.setRemoteDescription(
            new RTCSessionDescription({ type: sdp.type, sdp: sdp.sdp }),
          )
            .then(() => pc.createAnswer())
            .then((answer) => {
              pc.setLocalDescription(answer);
              emit("answer", {
                stationSocketId,
                sdp: { type: answer.type, sdp: answer.sdp }, // serialize!
              });
              console.log("📤 Sent answer to station");
            })
            .catch((e) => console.error("Error handling offer:", e));
        };

        const handleIceCandidate = ({ stationSocketId: fromId, candidate }) => {
          if (fromId !== stationSocketId) return;
          // Skip empty/end-of-candidates signals
          if (!candidate || !candidate.candidate) return;

          pc.addIceCandidate(new RTCIceCandidate(candidate)).catch((e) =>
            console.warn("ICE candidate error:", e.message),
          );
        };

        // Register listeners BEFORE requesting screen
        on("offer", handleOffer);
        on("icecandidate", handleIceCandidate);
        cleanupHandlersRef.current = { handleOffer, handleIceCandidate };

        // Now request screen from station
        emit("request-screen", { stationSocketId });
        console.log("📤 Requested screen from station:", stationSocketId);
      });
    },
    [emit, on, cleanup],
  );

  const disconnect = useCallback(() => {
    if (currentStationRef.current) {
      emit("stop-screen", { stationSocketId: currentStationRef.current });
    }
    cleanup();
  }, [emit, cleanup]);

  return { connectToStation, disconnect, currentStation: currentStationRef };
}
