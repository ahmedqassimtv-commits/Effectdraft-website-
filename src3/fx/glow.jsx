import { BorderBeam } from 'border-beam';
import { VoiceBeam, useMicrophone } from 'voice-glow';
import { useEffect, useRef } from 'react';
import { Page } from './index.jsx';

/** The Beam round something of the page while `active`. */
export const Beam = ({ node, active = true, radius = 20, size = 'md', colorVariant = 'ocean', strength = 0.8 }) =>
  <BorderBeam size={size} colorVariant={colorVariant} strength={strength} active={active} borderRadius={radius} theme="dark"><Page node={node} style={{ borderRadius: radius }} /></BorderBeam>;

/**
 * The message box of Draft AI, after the Voice Assistant Card of transitions.dev: the glow also rises, and breathes,
 * from the moment a message is sent until the first word of the answer (`thinking`). The Beam travels round it while an answer is written, and the voice glow rises from its
 * foot while the person speaks. `listening` starts and stops the microphone; `quiet` is for browsers that cannot give
 * the microphone to the glow and to speech recognition at once: the glow then follows `level`.
 */
export function Composer({ node, thinking, writing, listening, quiet, level, radius = 24, onMic }) {
  const mic = useMicrophone(), said = useRef(onMic); said.current = onMic;
  useEffect(() => { if (quiet) return; if (listening) mic.start(); else mic.stop(); }, [listening, quiet]);
  useEffect(() => { said.current?.(mic.state, mic.error); }, [mic.state]);
  return <BorderBeam size="md" colorVariant="colorful" strength={1} active={writing} borderRadius={radius} theme="dark">
    <VoiceBeam stream={mic.stream} {...(quiet || thinking ? { level } : {})} active={listening || thinking} processing={thinking} borderRadius={radius} theme="dark"><Page node={node} style={{ borderRadius: radius }} /></VoiceBeam>
  </BorderBeam>;
}
