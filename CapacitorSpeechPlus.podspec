require 'json'

package = JSON.parse(File.read(File.join(__dir__, 'package.json')))

Pod::Spec.new do |s|
  s.name = 'CapacitorSpeechPlus'
  s.version = package['version']
  s.summary = package['description']
  s.license = package['license']
  s.homepage = 'https://github.com/Centrim-Life-Pty-Ltd/capacitor-voice-transcription'
  s.author = 'Centrim Life Pty Ltd'
  s.source = { :git => 'https://github.com/Centrim-Life-Pty-Ltd/capacitor-voice-transcription.git', :tag => s.version.to_s }
  s.source_files = 'ios/Sources/**/*.{swift,h,m}'
  s.ios.deployment_target = '13.0'
  s.dependency 'Capacitor'
  s.swift_version = '5.1'
end
