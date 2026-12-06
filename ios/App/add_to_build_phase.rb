require 'xcodeproj'

project_path = '/Users/amin/metabase/metabase-workspace/ios/App/App.xcodeproj'
project = Xcodeproj::Project.open(project_path)
target = project.targets.first

group = project.main_group.find_subpath('App', false)

file1 = group.files.find { |f| f.path == 'AppUILibraryPlugin.swift' }
file2 = group.files.find { |f| f.path == 'AppUILibraryPlugin.m' }

sources_build_phase = target.source_build_phase

if file1 && !sources_build_phase.files_references.include?(file1)
  sources_build_phase.add_file_reference(file1)
  puts "Added swift file to build phase"
end

if file2 && !sources_build_phase.files_references.include?(file2)
  sources_build_phase.add_file_reference(file2)
  puts "Added m file to build phase"
end

project.save
